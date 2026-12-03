
-- A lease covers the multi-transaction cron run. Row locks and constraints
-- continue to protect each state transition if a process outlives its lease.
create table public.phase0_cron_lease (
  job text primary key,
  holder uuid not null,
  expires_at timestamptz not null,
  last_request_id uuid
);
alter table public.phase0_cron_lease enable row level security;
revoke all on public.phase0_cron_lease from public, anon, authenticated;

create function public.acquire_escalation_cron_lease(p_holder uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.phase0_cron_lease as lease (job, holder, expires_at)
  values ('escalation', p_holder, statement_timestamp() + interval '90 seconds')
  on conflict (job) do update
     set holder = excluded.holder, expires_at = excluded.expires_at
     where lease.expires_at <= statement_timestamp();
  return found;
end;
$$;

create function public.release_escalation_cron_lease(p_holder uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.phase0_cron_lease set expires_at = statement_timestamp()
  where job = 'escalation' and holder = p_holder;
$$;

revoke execute on function public.acquire_escalation_cron_lease(uuid) from public, anon, authenticated;
revoke execute on function public.release_escalation_cron_lease(uuid) from public, anon, authenticated;
grant execute on function public.acquire_escalation_cron_lease(uuid) to service_role;
grant execute on function public.release_escalation_cron_lease(uuid) to service_role;

create function public.load_escalation_cron_batch(p_holder uuid)
returns setof public.blood_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  cursor_id uuid;
  batch_size integer := 50;
begin
  select last_request_id into cursor_id from public.phase0_cron_lease
  where job = 'escalation' and holder = p_holder and expires_at > statement_timestamp()
  for update;
  if not found then
    raise exception 'Cron lease is no longer held';
  end if;

  return query
    select * from public.blood_requests
    where is_emergency and status in ('MATCHING', 'NO_MATCH_FOUND')
      and (expires_at is null or expires_at > statement_timestamp())
      and (cursor_id is null or id > cursor_id)
    order by id limit batch_size;
  -- An empty page means the next run can start from the first request.
  if not found then
    update public.phase0_cron_lease set last_request_id = null
    where job = 'escalation' and holder = p_holder;
  end if;
end;
$$;

create function public.save_escalation_cron_cursor(p_holder uuid, p_request_id uuid default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.phase0_cron_lease set last_request_id = p_request_id
  where job = 'escalation' and holder = p_holder and expires_at > statement_timestamp();
$$;

revoke execute on function public.load_escalation_cron_batch(uuid) from public, anon, authenticated;
revoke execute on function public.save_escalation_cron_cursor(uuid, uuid) from public, anon, authenticated;
grant execute on function public.load_escalation_cron_batch(uuid) to service_role;
grant execute on function public.save_escalation_cron_cursor(uuid, uuid) to service_role;
