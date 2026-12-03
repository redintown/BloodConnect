
-- Keep the legacy stored flag for compatibility. Business decisions use the
-- current UTC calendar date and the existing 56-day interval.
create function public.donor_donation_interval_met(p_last_donation date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_last_donation is null
    or (statement_timestamp() at time zone 'UTC')::date - p_last_donation >= 56;
$$;

revoke execute on function public.donor_donation_interval_met(date) from public, anon;
grant execute on function public.donor_donation_interval_met(date) to authenticated, service_role;

create or replace function public.find_nearby_match_candidates(
  p_lat double precision,
  p_lng double precision,
  p_requester_id uuid,
  p_radius_meters double precision
)
returns table (
  donor_id uuid,
  blood_group blood_group,
  is_eligible boolean,
  verification_status verification_status,
  is_available boolean,
  is_available_at_night boolean,
  distance_meters double precision
)
language sql
stable
security definer
set search_path = public
as $$
  select
    dp.id as donor_id,
    dp.blood_group,
    public.donor_donation_interval_met(dp.last_donation_date),
    dp.verification_status,
    coalesce(da.is_available, false) as is_available,
    coalesce(da.is_available_at_night, false) as is_available_at_night,
    extensions.ST_Distance(
      dp.location,
      extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography
    ) as distance_meters
  from donor_profiles dp
  left join donor_availability da on da.donor_id = dp.id
  where dp.location is not null
    and public.donor_donation_interval_met(dp.last_donation_date)
    and dp.verification_status <> 'REJECTED'::verification_status
    and coalesce(da.is_available, false) = true
    and dp.user_id is distinct from p_requester_id
    and extensions.ST_DWithin(
      dp.location,
      extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography,
      p_radius_meters
    )
  order by distance_meters asc;
$$;

create or replace function public.find_emergency_response_candidates(
  p_lat double precision,
  p_lng double precision,
  p_requester_id uuid,
  p_max_radius_meters double precision default 50000
)
returns table (
  donor_id uuid,
  user_id uuid,
  blood_group blood_group,
  is_eligible boolean,
  verification_status verification_status,
  is_available boolean,
  emergency_response_enabled boolean,
  emergency_radius_km numeric,
  distance_meters double precision
)
language sql
stable
security definer
set search_path = public
as $$
  select
    dp.id as donor_id,
    dp.user_id,
    dp.blood_group,
    public.donor_donation_interval_met(dp.last_donation_date),
    dp.verification_status,
    coalesce(da.is_available, false) as is_available,
    coalesce(da.emergency_response_enabled, false) as emergency_response_enabled,
    coalesce(da.emergency_radius_km, 10) as emergency_radius_km,
    extensions.ST_Distance(
      dp.location,
      extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography
    ) as distance_meters
  from donor_profiles dp
  inner join donor_availability da on da.donor_id = dp.id
  where dp.location is not null
    and public.donor_donation_interval_met(dp.last_donation_date)
    and dp.verification_status <> 'REJECTED'::verification_status
    and coalesce(da.emergency_response_enabled, false) = true
    and dp.user_id is distinct from p_requester_id
    and extensions.ST_DWithin(
      dp.location,
      extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography,
      least(
        coalesce(da.emergency_radius_km, 10) * 1000,
        p_max_radius_meters
      )
    )
  order by distance_meters asc;
$$;

create or replace function public.accept_blood_request_match(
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
  v_available boolean;
  v_emergency_opt_in boolean;
  v_request blood_requests%rowtype;
  v_request_id uuid;
  v_donor_id uuid;
begin
  if p_match_id is null or p_donor_user_id is null then
    raise exception 'BC_VALIDATION' using errcode = 'P0001';
  end if;

  select blood_request_id, donor_id
    into v_request_id, v_donor_id
  from blood_request_matches
  where id = p_match_id;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  select * into v_request
  from blood_requests
  where id = v_request_id
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_request.status is distinct from 'MATCHING'::blood_request_status
     or v_request.expires_at <= statement_timestamp() then
    raise exception 'BC_REQUEST_NOT_MATCHING' using errcode = 'P0004';
  end if;

  select * into v_donor
  from donor_profiles
  where id = v_donor_id
  for update;

  if not found or v_donor.user_id is distinct from p_donor_user_id then
    raise exception 'BC_UNAUTHORIZED' using errcode = 'P0003';
  end if;

  if v_donor.verification_status = 'REJECTED' or not public.donor_donation_interval_met(v_donor.last_donation_date) then
    raise exception 'BC_INELIGIBLE' using errcode = 'P0004';
  end if;

  -- Phase 10B: re-check compatibility at accept (donor may have changed blood_group).
  if not public.is_whole_blood_compatible(v_donor.blood_group, v_request.blood_group) then
    raise exception 'BC_INCOMPATIBLE' using errcode = 'P0004';
  end if;

  select
    coalesce(da.is_available, false),
    coalesce(da.emergency_response_enabled, false)
  into v_available, v_emergency_opt_in
  from donor_availability da
  where da.donor_id = v_donor.id;

  if coalesce(v_available, false) is not true then
    -- Phase 6: emergency requests may be accepted by opted-in busy donors.
    if not (
      coalesce(v_request.is_emergency, false) = true
      and coalesce(v_emergency_opt_in, false) = true
    ) then
      raise exception 'BC_UNAVAILABLE' using errcode = 'P0004';
    end if;
  end if;

  select * into v_match
  from blood_request_matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'BC_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_match.status not in (
    'MATCHED'::donor_response_status,
    'NOTIFIED'::donor_response_status,
    'VIEWED'::donor_response_status
  ) then
    raise exception 'BC_MATCH_TERMINAL' using errcode = 'P0004';
  end if;

  update blood_request_matches
  set status = 'ACCEPTED'::donor_response_status,
      responded_at = now()
  where id = v_match.id;

  update blood_request_matches
  set status = 'EXPIRED'::donor_response_status
  where blood_request_id = v_match.blood_request_id
    and id is distinct from v_match.id
    and status in (
      'MATCHED'::donor_response_status,
      'NOTIFIED'::donor_response_status,
      'VIEWED'::donor_response_status
    );

  update blood_requests
  set status = 'DONOR_ACCEPTED'::blood_request_status,
      updated_at = now()
  where id = v_match.blood_request_id
    and status = 'MATCHING'::blood_request_status;

  if not found then
    raise exception 'BC_REQUEST_NOT_MATCHING' using errcode = 'P0004';
  end if;
end;
$$;
