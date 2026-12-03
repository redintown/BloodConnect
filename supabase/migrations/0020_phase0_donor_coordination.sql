
alter table public.blood_request_matches
  add column coordination_review_at timestamptz;

-- Close outdated contact paths and open escalations in the request lock's transaction.
create function public.close_request_outreach()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  close_reason text;
begin
  if new.status in ('CANCELLED', 'EXPIRED', 'COMPLETED') then
    update public.blood_request_matches set status = 'EXPIRED'
    where blood_request_id = new.id
      and (status in ('MATCHED', 'NOTIFIED', 'VIEWED')
        or (status = 'ACCEPTED' and new.status <> 'COMPLETED'));
  end if;

  close_reason := case new.status
    when 'DONOR_ACCEPTED' then 'DONOR_ACCEPTED'
    when 'DONOR_ON_THE_WAY' then 'DONOR_ACCEPTED'
    when 'COMPLETED' then 'REQUEST_COMPLETED'
    when 'CANCELLED' then 'REQUEST_CANCELLED'
    when 'EXPIRED' then 'REQUEST_EXPIRED'
    else null
  end;
  if close_reason is not null then
    update public.emergency_events
    set status = case when new.status in ('CANCELLED', 'EXPIRED')
                      then 'CANCELLED'::public.emergency_event_status else 'RESOLVED'::public.emergency_event_status end,
        resolved_at = statement_timestamp(),
        metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('closeReason', close_reason)
    where blood_request_id = new.id and status = 'OPEN'
      and level in ('BLOOD_BANKS_HOSPITALS', 'ADMIN_INTERVENTION');
  end if;
  return new;
end;
$$;

revoke execute on function public.close_request_outreach() from public, anon, authenticated;

create trigger phase0_close_request_outreach
after update of status on public.blood_requests
for each row when (new.status is distinct from old.status)
execute function public.close_request_outreach();

-- Only the service may call this routine. Actor IDs come from authenticated actions.
-- The accepted match ID scopes retries to the original coordination attempt.
create function public.recover_donor_coordination(
  p_match_id uuid, p_mode text, p_actor_id uuid default null
)
returns text
language plpgsql
set search_path = ''
as $$
declare
  request_row public.blood_requests%rowtype;
  match_row public.blood_request_matches%rowtype;
  donor_user uuid;
  target_status public.blood_request_status;
  notice_title text;
  notice_body text;
  now_at timestamptz := statement_timestamp();
begin
  select r.* into request_row
  from public.blood_requests r
  join public.blood_request_matches m on m.blood_request_id = r.id
  where m.id = p_match_id
  for update of r;
  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into match_row from public.blood_request_matches
  where id = p_match_id for update;
  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;
  select user_id into donor_user from public.donor_profiles where id = match_row.donor_id;

  if p_mode = 'WITHDRAW' then
    if p_actor_id is null or p_actor_id is distinct from donor_user then
      raise exception 'BC_UNAUTHORIZED' using errcode = '42501';
    end if;
  elsif p_mode = 'CONFIRM_NO_DONATION' then
    if p_actor_id is null or p_actor_id is distinct from request_row.requester_id then
      raise exception 'BC_UNAUTHORIZED' using errcode = '42501';
    end if;
  elsif p_mode is distinct from 'INACTIVITY' then
    raise exception 'BC_VALIDATION' using errcode = '22023';
  end if;

  if match_row.status <> 'ACCEPTED' or request_row.status not in ('DONOR_ACCEPTED', 'DONOR_ON_THE_WAY') then
    return 'UNCHANGED';
  end if;

  if p_mode = 'INACTIVITY' and request_row.status = 'DONOR_ACCEPTED'
     and coalesce(match_row.responded_at, request_row.updated_at) > now_at - interval '30 minutes' then
    return 'UNCHANGED';
  end if;

  if request_row.status = 'DONOR_ON_THE_WAY' and p_mode <> 'CONFIRM_NO_DONATION' then
    if match_row.coordination_review_at is not null
       or (p_mode = 'INACTIVITY' and request_row.updated_at > now_at - interval '60 minutes') then
      return 'UNCHANGED';
    end if;
    update public.blood_request_matches set coordination_review_at = now_at where id = p_match_id;
    notice_title := 'Confirm donor coordination';
    notice_body := 'Contact the donor or hospital to confirm whether the donation happened or is still planned before searching again.';
  else
    if p_mode = 'CONFIRM_NO_DONATION'
       and (request_row.status <> 'DONOR_ON_THE_WAY' or match_row.coordination_review_at is null) then
      return 'UNCHANGED';
    end if;
    update public.blood_request_matches set status = 'EXPIRED', responded_at = now_at where id = p_match_id;
    target_status := case when request_row.expires_at <= now_at then 'EXPIRED' else 'MATCHING' end;
    update public.blood_requests set status = target_status where id = request_row.id;

    if target_status = 'MATCHING' then
      notice_title := 'Donor coordination ended';
      notice_body := 'Check the request and use Find matching donors to contact a new donor if blood is still needed.';
    else
      notice_title := 'Blood request expired';
      notice_body := 'The request deadline passed. Review the situation before creating another request.';
    end if;
  end if;

  -- The match transition/review marker and notification commit together.
  insert into public.notifications (recipient_id, blood_request_id, match_id, channel, status, payload, sent_at)
  values (request_row.requester_id, request_row.id, p_match_id, 'IN_APP', 'SENT',
    jsonb_build_object('title', notice_title, 'body', notice_body, 'coordination', coalesce(target_status::text, 'REVIEW')),
    now_at);

  if target_status is not null and donor_user is not null and p_mode <> 'WITHDRAW' then
    insert into public.notifications (recipient_id, blood_request_id, match_id, channel, status, payload, sent_at)
    values (donor_user, request_row.id, p_match_id, 'IN_APP', 'SENT',
      jsonb_build_object('title', 'Donor coordination ended',
        'body', 'This match is closed. If you already donated or are at the hospital, contact the hospital to verify next steps.',
        'coordination', target_status::text), now_at);
  end if;

  return coalesce(target_status::text, 'REVIEW');
end;
$$;

revoke execute on function public.recover_donor_coordination(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.recover_donor_coordination(uuid, text, uuid) to service_role;

create function public.process_donor_coordination_inactivity()
returns table (reopened integer, expired integer, reviewed integer)
language plpgsql
set search_path = ''
as $$
declare
  due record;
  outcome text;
begin
  reopened := 0;
  expired := 0;
  reviewed := 0;
  for due in
    select m.id
    from public.blood_requests r
    join public.blood_request_matches m on m.blood_request_id = r.id and m.status = 'ACCEPTED'
    where (r.status = 'DONOR_ACCEPTED'
           and coalesce(m.responded_at, r.updated_at) <= statement_timestamp() - interval '30 minutes')
       or (r.status = 'DONOR_ON_THE_WAY' and m.coordination_review_at is null
           and r.updated_at <= statement_timestamp() - interval '60 minutes')
    order by r.updated_at, r.id
    limit 100
    for update of r skip locked
  loop
    outcome := public.recover_donor_coordination(due.id, 'INACTIVITY');
    reopened := reopened + (outcome = 'MATCHING')::integer;
    expired := expired + (outcome = 'EXPIRED')::integer;
    reviewed := reviewed + (outcome = 'REVIEW')::integer;
  end loop;
  return next;
end;
$$;

revoke execute on function public.process_donor_coordination_inactivity() from public, anon, authenticated;
grant execute on function public.process_donor_coordination_inactivity() to service_role;

create or replace function public.blood_request_matches_guard_open_on_terminal()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  request_status public.blood_request_status;
  deadline timestamptz;
begin
  if new.status in ('MATCHED', 'NOTIFIED', 'VIEWED') then
    if tg_op = 'INSERT' then
      select status, expires_at into request_status, deadline from public.blood_requests
      where id = new.blood_request_id for update;
    else
      select status, expires_at into request_status, deadline from public.blood_requests
      where id = new.blood_request_id;
    end if;

    if not found then
      raise exception 'BC_NOT_FOUND: blood request' using errcode = 'P0002';
    end if;
    if request_status not in ('PENDING', 'MATCHING', 'NO_MATCH_FOUND')
       or deadline <= statement_timestamp() then
      raise exception 'BC_REQUEST_TERMINAL: cannot open matches on terminal request' using errcode = 'P0004';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.decline_blood_request_match(
  p_match_id uuid,
  p_donor_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match blood_request_matches%rowtype;
  v_donor donor_profiles%rowtype;
  v_request blood_requests%rowtype;
begin
  if p_match_id is null or p_donor_user_id is null then
    raise exception 'BC_VALIDATION' using errcode = 'P0001';
  end if;

  select * into v_request
  from blood_requests
  where id = (select blood_request_id from blood_request_matches where id = p_match_id)
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_match
  from blood_request_matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_donor
  from donor_profiles
  where id = v_match.donor_id;

  if not found or v_donor.user_id is distinct from p_donor_user_id then
    raise exception 'BC_UNAUTHORIZED' using errcode = 'P0003';
  end if;

  if v_match.status not in (
    'MATCHED'::donor_response_status,
    'NOTIFIED'::donor_response_status,
    'VIEWED'::donor_response_status
  ) then
    raise exception 'BC_MATCH_TERMINAL' using errcode = 'P0004';
  end if;



  if v_request.status is distinct from 'MATCHING'::blood_request_status then
    raise exception 'BC_REQUEST_NOT_MATCHING' using errcode = 'P0004';
  end if;

  update blood_request_matches
  set status = 'DECLINED'::donor_response_status,
      responded_at = now()
  where id = v_match.id;
end;
$$;

create or replace function public.mark_donor_on_the_way(
  p_match_id uuid,
  p_donor_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match blood_request_matches%rowtype;
  v_donor donor_profiles%rowtype;
  v_request blood_requests%rowtype;
begin
  if p_match_id is null or p_donor_user_id is null then
    raise exception 'BC_VALIDATION' using errcode = 'P0001';
  end if;

  select * into v_request
  from blood_requests
  where id = (select blood_request_id from blood_request_matches where id = p_match_id)
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_match
  from blood_request_matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_donor
  from donor_profiles
  where id = v_match.donor_id;

  if not found or v_donor.user_id is distinct from p_donor_user_id then
    raise exception 'BC_UNAUTHORIZED' using errcode = 'P0003';
  end if;

  if v_match.status is distinct from 'ACCEPTED'::donor_response_status then
    raise exception 'BC_MATCH_NOT_ACCEPTED' using errcode = 'P0004';
  end if;



  if v_request.status is distinct from 'DONOR_ACCEPTED'::blood_request_status then
    raise exception 'BC_INVALID_STATUS' using errcode = 'P0004';
  end if;

  update blood_requests
  set status = 'DONOR_ON_THE_WAY'::blood_request_status,
      updated_at = now()
  where id = v_request.id
    and status = 'DONOR_ACCEPTED'::blood_request_status;

  if not found then
    raise exception 'BC_INVALID_STATUS' using errcode = 'P0004';
  end if;
end;
$$;
