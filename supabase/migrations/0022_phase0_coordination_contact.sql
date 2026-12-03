
create function public.get_active_donor_coordination_contact(p_match_id uuid, p_viewer_id uuid)
returns table (
  request_id uuid, request_status public.blood_request_status, review_required boolean,
  viewer_is_requester boolean, donor_name text, donor_phone text,
  donor_blood_group public.blood_group, distance_meters double precision,
  contact_name text, contact_phone text, hospital_name text,
  blood_group public.blood_group, quantity_units integer, urgency public.request_urgency,
  required_by timestamptz, notes text
)
language sql
stable
set search_path = ''
as $$
  select r.id, r.status, m.coordination_review_at is not null, r.requester_id = p_viewer_id,
    case when r.requester_id = p_viewer_id then coalesce(p.full_name, 'Donor') end,
    case when r.requester_id = p_viewer_id then p.phone end,
    d.blood_group,
    m.distance_meters::double precision,
    case when d.user_id = p_viewer_id then r.contact_name end,
    case when d.user_id = p_viewer_id then r.contact_phone end,
    r.hospital_name_freeform, r.blood_group, r.quantity_units, r.urgency, r.required_by,
    case when d.user_id = p_viewer_id then r.notes end
  from public.blood_request_matches m
  join public.blood_requests r on r.id = m.blood_request_id
  join public.donor_profiles d on d.id = m.donor_id
  join public.profiles p on p.id = d.user_id
  where m.id = p_match_id and m.status = 'ACCEPTED'
    and r.status in ('DONOR_ACCEPTED', 'DONOR_ON_THE_WAY')
    and p_viewer_id in (r.requester_id, d.user_id);
$$;

revoke execute on function public.get_active_donor_coordination_contact(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_active_donor_coordination_contact(uuid, uuid) to service_role;

create function public.confirm_coordinated_donation(
  p_request_id uuid, p_requester_id uuid, p_match_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.blood_requests
  where id = p_request_id and requester_id = p_requester_id for update;
  if not found then
    raise exception 'BC_UNAUTHORIZED' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.blood_request_matches
    where id = p_match_id and blood_request_id = p_request_id and status = 'ACCEPTED'
  ) then
    raise exception 'BC_INVALID_STATUS' using errcode = 'P0004';
  end if;
  return public.confirm_donation_received(p_request_id, p_requester_id);
end;
$$;

revoke execute on function public.confirm_coordinated_donation(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.confirm_coordinated_donation(uuid, uuid, uuid) to service_role;
