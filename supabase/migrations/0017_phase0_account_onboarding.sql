
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'User'),
    nullif(trim(new.raw_user_meta_data->>'phone'), '')
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role) values (new.id, 'REQUESTER')
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke insert, update, delete on public.user_roles from anon, authenticated;

create function public.enable_own_donor_role()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  applicant uuid := auth.uid();
begin
  if auth.role() is distinct from 'authenticated' or applicant is null then
    raise exception 'BC_UNAUTHORIZED' using errcode = '42501';
  end if;

  -- The requester insert also repairs accounts that previously had no role.
  if not exists (select 1 from public.user_roles where user_id = applicant) then
    insert into public.user_roles (user_id, role) values (applicant, 'REQUESTER')
    on conflict (user_id, role) do nothing;
  end if;

  insert into public.user_roles (user_id, role) values (applicant, 'DONOR')
  on conflict (user_id, role) do nothing;
end;
$$;

revoke execute on function public.enable_own_donor_role() from public, anon, service_role;
grant execute on function public.enable_own_donor_role() to authenticated;

create function public.submit_own_organization_application(
  p_role public.app_role, p_name text, p_phone text, p_address text,
  p_lat double precision, p_lng double precision
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  applicant uuid := auth.uid();
  application_id uuid;
  point extensions.geography;
begin
  if auth.role() is distinct from 'authenticated' or applicant is null then
    raise exception 'BC_UNAUTHORIZED' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('HOSPITAL', 'BLOOD_BANK')
     or length(trim(coalesce(p_name, ''))) not between 2 and 200
     or length(trim(coalesce(p_address, ''))) not between 5 and 300
     or length(trim(coalesce(p_phone, ''))) not between 7 and 20
     or trim(p_phone) !~ '^[0-9+()[:space:]-]+$'
     or p_lat is null or p_lat not between -90 and 90
     or p_lng is null or p_lng not between -180 and 180 then
    raise exception 'BC_VALIDATION' using errcode = '22023';
  end if;

  point := extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
  if p_role = 'HOSPITAL' then
    insert into public.hospitals (user_id, name, phone, address, location)
    values (applicant, trim(p_name), trim(p_phone), trim(p_address), point)
    on conflict (user_id) where user_id is not null do update
    set name = excluded.name, phone = excluded.phone, address = excluded.address,
        location = excluded.location, verification_status = 'PENDING'
    where hospitals.verification_status in ('REJECTED', 'UNVERIFIED')
    returning id into application_id;
  else
    insert into public.blood_banks (user_id, name, phone, address, location)
    values (applicant, trim(p_name), trim(p_phone), trim(p_address), point)
    on conflict (user_id) where user_id is not null do update
    set name = excluded.name, phone = excluded.phone, address = excluded.address,
        location = excluded.location, verification_status = 'PENDING'
    where blood_banks.verification_status in ('REJECTED', 'UNVERIFIED')
    returning id into application_id;
  end if;

  if application_id is null then
    raise exception 'BC_CONFLICT: application is already pending or verified' using errcode = 'P0004';
  end if;
  return application_id;
end;
$$;

revoke execute on function public.submit_own_organization_application(public.app_role, text, text, text, double precision, double precision)
  from public, anon, service_role;
grant execute on function public.submit_own_organization_application(public.app_role, text, text, text, double precision, double precision)
  to authenticated;

create function public.grant_role_on_organization_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' or new.user_id is null
     or new.verified_by is null
     or not exists (
       select 1 from public.user_roles where user_id = new.verified_by and role = 'ADMIN'
     ) then
    raise exception 'BC_UNAUTHORIZED: organization approval requires an administrator' using errcode = '42501';
  end if;

  insert into public.user_roles (user_id, role) values (new.user_id, tg_argv[0]::public.app_role)
  on conflict (user_id, role) do nothing;
  return new;
end;
$$;

revoke execute on function public.grant_role_on_organization_approval() from public, anon, authenticated;

create trigger hospitals_grant_approved_role
after update of verification_status on public.hospitals
for each row when (new.verification_status = 'VERIFIED' and old.verification_status is distinct from new.verification_status and new.user_id is not null)
execute function public.grant_role_on_organization_approval('HOSPITAL');

create trigger blood_banks_grant_approved_role
after update of verification_status on public.blood_banks
for each row when (new.verification_status = 'VERIFIED' and old.verification_status is distinct from new.verification_status and new.user_id is not null)
execute function public.grant_role_on_organization_approval('BLOOD_BANK');
