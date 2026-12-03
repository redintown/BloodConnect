
-- Serialize the stage transition with donor acceptance, completion and expiry.
-- Recipients, targets and the event commit together.
create function public.publish_emergency_escalation(
  p_request_id uuid, p_reason text, p_manual boolean,
  p_radius_meters double precision, p_summary jsonb, p_prior_event_id uuid default null
)
returns setof public.emergency_events
language plpgsql
set search_path = ''
as $$
declare
  request_row public.blood_requests%rowtype;
  active public.emergency_events%rowtype;
  opened public.emergency_events%rowtype;
  org record;
  target_id uuid;
  org_count integer := 0;
begin
  select * into request_row from public.blood_requests where id = p_request_id for update;
  if not found or not request_row.is_emergency
     or request_row.status not in ('MATCHING', 'NO_MATCH_FOUND')
     or request_row.expires_at <= statement_timestamp()
     or exists (
       select 1 from public.blood_request_matches
       where blood_request_id = p_request_id and status = 'ACCEPTED'
     ) then
    return;
  end if;

  select * into active from public.emergency_events
  where blood_request_id = p_request_id and status = 'OPEN'
    and level in ('BLOOD_BANKS_HOSPITALS', 'ADMIN_INTERVENTION')
  for update;

  if p_prior_event_id is null then
    if active.id is not null then return; end if;
    if not p_manual then
      select * into active from public.emergency_events
      where blood_request_id = p_request_id and level in ('BLOOD_BANKS_HOSPITALS', 'ADMIN_INTERVENTION')
      order by triggered_at desc, id desc limit 1;
      if found and (active.metadata->>'closeReason') is distinct from 'DONOR_ACCEPTED' then
        return;
      end if;
    end if;
    insert into public.emergency_events (blood_request_id, level, metadata)
    values (p_request_id, 'BLOOD_BANKS_HOSPITALS',
      jsonb_build_object('reason', p_reason, 'manual', p_manual))
    returning * into opened;

    for org in select * from public.find_nearby_escalation_organizations(p_request_id, p_radius_meters)
    loop
      insert into public.emergency_event_targets
        (emergency_event_id, organization_type, organization_id, distance_meters)
      values (opened.id, org.organization_type, org.organization_id, org.distance_meters)
      returning id into target_id;

      insert into public.notifications (recipient_id, blood_request_id, kind, channel, status, sent_at, payload)
      values (org.user_id, p_request_id, 'ESCALATION_ORG', 'IN_APP', 'SENT', statement_timestamp(),
        p_summary || jsonb_build_object(
          'title', 'Emergency blood request escalated',
          'body', 'A nearby emergency blood request needs organization support.',
          'targetId', target_id, 'organizationType', org.organization_type,
          'organizationId', org.organization_id, 'organizationName', org.name,
          'approximateDistanceKm', case
            when org.distance_meters <= 1000 then 1 when org.distance_meters <= 2000 then 2
            when org.distance_meters <= 5000 then 5 when org.distance_meters <= 10000 then 10
            when org.distance_meters <= 15000 then 15 else 30 end))
      on conflict (recipient_id, blood_request_id, kind)
        where blood_request_id is not null and kind is not null do update
      set payload = excluded.payload, sent_at = excluded.sent_at, read_at = null;
      org_count := org_count + 1;
    end loop;

    update public.emergency_events
    set metadata = metadata || jsonb_build_object('organizationCount', org_count)
    where id = opened.id returning * into opened;
    insert into public.notifications (recipient_id, blood_request_id, kind, channel, status, sent_at, payload)
    values (request_row.requester_id, p_request_id, 'ESCALATION_REQUESTER', 'IN_APP', 'SENT', statement_timestamp(),
      jsonb_build_object('title', 'Request escalated',
        'body', case when org_count > 0 then 'Your emergency request was escalated to nearby organizations.'
                     else 'Your emergency request was escalated for follow-up.' end,
        'escalationLevel', 'BLOOD_BANKS_HOSPITALS', 'organizationCount', org_count, 'reason', p_reason))
    on conflict do nothing;
  else
    if active.id is distinct from p_prior_event_id or active.level <> 'BLOOD_BANKS_HOSPITALS' then
      return;
    end if;

    update public.emergency_events
    set status = 'RESOLVED', resolved_at = statement_timestamp(),
        metadata = metadata || jsonb_build_object('closeReason', 'PROMOTED_TO_ADMIN')
    where id = active.id;

    insert into public.emergency_events (blood_request_id, level, metadata)
    values (p_request_id, 'ADMIN_INTERVENTION',
      jsonb_build_object('reason', 'NO_RESPONSE', 'priorEventId', active.id))
    returning * into opened;

    insert into public.notifications (recipient_id, blood_request_id, kind, channel, status, sent_at, payload)
    select u.user_id, p_request_id, 'ESCALATION_ADMIN', 'IN_APP', 'SENT', statement_timestamp(),
           p_summary || jsonb_build_object('title', 'Admin escalation required',
             'body', 'An emergency blood request needs admin intervention.')
    from public.user_roles u where u.role = 'ADMIN'
    on conflict do nothing;
    insert into public.notifications (recipient_id, blood_request_id, kind, channel, status, sent_at, payload)
    values (request_row.requester_id, p_request_id, 'ESCALATION_REQUESTER_ADMIN', 'IN_APP', 'SENT', statement_timestamp(),
      jsonb_build_object('title', 'Admin reviewing your request',
        'body', 'Nearby organizations have not resolved the emergency. An admin has been notified.',
        'escalationLevel', 'ADMIN_INTERVENTION'))
    on conflict do nothing;
  end if;

  return next opened;
end;
$$;

revoke execute on function public.publish_emergency_escalation(uuid, text, boolean, double precision, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function public.publish_emergency_escalation(uuid, text, boolean, double precision, jsonb, uuid)
  to service_role;

create or replace function public.respond_to_escalation_target(
  p_target_id uuid,
  p_response org_escalation_response,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target emergency_event_targets%rowtype;
  v_event emergency_events%rowtype;
  v_request blood_requests%rowtype;
  v_allowed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'BC_UNAUTHORIZED' using errcode = 'P0003';
  end if;

  if p_response is null or p_response not in (
    'ACKNOWLEDGED'::org_escalation_response,
    'CAN_SUPPLY'::org_escalation_response,
    'CANNOT_HELP'::org_escalation_response
  ) then
    raise exception 'BC_VALIDATION' using errcode = 'P0001';
  end if;

  select * into v_request
  from blood_requests
  where id = (
    select e.blood_request_id from emergency_events e
    join emergency_event_targets t on t.emergency_event_id = e.id
    where t.id = p_target_id
  )
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_target
  from emergency_event_targets
  where id = p_target_id
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_event
  from emergency_events
  where id = v_target.emergency_event_id
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_event.status is distinct from 'OPEN'::emergency_event_status then
    raise exception 'BC_ESCALATION_CLOSED' using errcode = 'P0004';
  end if;



  -- Donor acceptance / terminal request wins — org response becomes no-op conflict.
  if v_request.expires_at <= statement_timestamp() or v_request.status in (
    'DONOR_ACCEPTED'::blood_request_status,
    'DONOR_ON_THE_WAY'::blood_request_status,
    'COMPLETED'::blood_request_status,
    'CANCELLED'::blood_request_status,
    'EXPIRED'::blood_request_status
  ) then
    raise exception 'BC_REQUEST_TERMINAL' using errcode = 'P0004';
  end if;

  if exists (
    select 1 from user_roles ur
    where ur.user_id = auth.uid() and ur.role = 'ADMIN'::app_role
  ) then
    v_allowed := true;
  elsif v_target.organization_type = 'HOSPITAL' then
    select exists (
      select 1 from hospitals h
      where h.id = v_target.organization_id and h.user_id = auth.uid()
    ) into v_allowed;
  elsif v_target.organization_type = 'BLOOD_BANK' then
    select exists (
      select 1 from blood_banks b
      where b.id = v_target.organization_id and b.user_id = auth.uid()
    ) into v_allowed;
  end if;

  if not v_allowed then
    raise exception 'BC_UNAUTHORIZED' using errcode = 'P0003';
  end if;

  update emergency_event_targets
  set status = p_response,
      responded_at = now(),
      notes = nullif(trim(p_notes), '')
  where id = v_target.id;
end;
$$;

-- Repair legacy events left open before request transitions closed them atomically.
create function public.reconcile_closed_request_escalations(p_request_ids uuid[] default null)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  affected integer;
begin
  with closed as (
    select e.id, r.status as request_status
    from public.emergency_events e
    join public.blood_requests r on r.id = e.blood_request_id
    where e.status = 'OPEN' and e.level in ('BLOOD_BANKS_HOSPITALS', 'ADMIN_INTERVENTION')
      and r.status in ('DONOR_ACCEPTED', 'DONOR_ON_THE_WAY', 'COMPLETED', 'CANCELLED', 'EXPIRED')
      and (p_request_ids is null or r.id = any(p_request_ids))
    order by r.id
    limit 100
    for update of r skip locked
  )
  update public.emergency_events e
  set status = case when closed.request_status in ('CANCELLED', 'EXPIRED')
                    then 'CANCELLED'::public.emergency_event_status else 'RESOLVED'::public.emergency_event_status end,
      resolved_at = statement_timestamp(),
      metadata = e.metadata || jsonb_build_object('closeReason', case closed.request_status
        when 'COMPLETED' then 'REQUEST_COMPLETED'
        when 'CANCELLED' then 'REQUEST_CANCELLED'
        when 'EXPIRED' then 'REQUEST_EXPIRED'
        else 'DONOR_ACCEPTED'
      end)
  from closed where e.id = closed.id and e.status = 'OPEN';
  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke execute on function public.reconcile_closed_request_escalations(uuid[]) from public, anon, authenticated;
grant execute on function public.reconcile_closed_request_escalations(uuid[]) to service_role;
