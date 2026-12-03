
-- Existing null deadlines are left for explicit operational review.
create function public.set_phase0_request_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  deadline_changed boolean := true;
begin
  if tg_op = 'INSERT' and auth.role() is distinct from 'service_role' then
    new.created_at := statement_timestamp();
  elsif tg_op = 'UPDATE' then
    new.created_at := old.created_at;
    deadline_changed := new.required_by is distinct from old.required_by;
  end if;

  if deadline_changed and new.required_by is not null
     and (not isfinite(new.required_by) or new.required_by <= statement_timestamp())
     and auth.role() is distinct from 'service_role' then
    raise exception 'BC_VALIDATION: deadline must be in the future' using errcode = '22023';
  end if;
  new.expires_at := coalesce(
    new.required_by,
    new.created_at + case when new.is_emergency then interval '4 hours' else interval '24 hours' end
  );
  return new;
end;
$$;

revoke execute on function public.set_phase0_request_expiry() from public, anon, authenticated;

create trigger phase0_request_expiry
before insert or update of required_by, is_emergency, expires_at, created_at on public.blood_requests
for each row execute function public.set_phase0_request_expiry();

create index phase0_due_request_expiry on public.blood_requests (expires_at, id)
where expires_at is not null and status in ('PENDING', 'MATCHING', 'DONOR_CONTACTED', 'NO_MATCH_FOUND');

create function public.expire_due_blood_requests()
returns integer
language plpgsql
set search_path = ''
as $$
declare
  affected integer;
begin
  with due as (
    select id
    from public.blood_requests
    where expires_at <= statement_timestamp()
      and status in ('PENDING', 'MATCHING', 'DONOR_CONTACTED', 'NO_MATCH_FOUND')
    order by expires_at, id
    limit 100
    for update skip locked
  )
  update public.blood_requests r
  set status = 'EXPIRED'
  from due where r.id = due.id;
  get diagnostics affected = row_count;
  return affected;
end;
$$;

revoke execute on function public.expire_due_blood_requests() from public, anon, authenticated;
grant execute on function public.expire_due_blood_requests() to service_role;
