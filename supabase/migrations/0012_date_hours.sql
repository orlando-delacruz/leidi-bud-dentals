-- 0012: One-day branch hours.
-- A dated schedule replaces that date's whole weekly schedule, breaks included.
-- Removing it restores the weekly hours. Writes go through save_date_hours.

create table public.branch_date_hours (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  local_date date not null,
  open_local time not null,
  close_local time not null,
  check (open_local < close_local)
);

create index branch_date_hours_branch_date_idx
on public.branch_date_hours (branch_id, local_date);

alter table public.branch_date_hours enable row level security;

revoke all on public.branch_date_hours from anon, authenticated;
grant select on public.branch_date_hours to anon, authenticated;

create policy branch_date_hours_public_read on public.branch_date_hours
for select to anon, authenticated
using (
  public.demo_access_allowed()
  and exists (
    select 1 from public.branches b
    where b.id = branch_date_hours.branch_id and b.active
  )
);

create policy branch_date_hours_staff_read on public.branch_date_hours
for select to authenticated
using (public.has_branch_access(branch_id));

create or replace function public.branch_windows(p_branch_id uuid, p_local_date date)
returns table (open_local time, close_local time)
language sql
stable
security definer
set search_path = ''
as $$
  select d.open_local, d.close_local
  from public.branch_date_hours d
  where d.branch_id = p_branch_id
    and d.local_date = p_local_date
  union all
  select h.open_local, h.close_local
  from public.branch_hours h
  where h.branch_id = p_branch_id
    and h.weekday = extract(isodow from p_local_date)::integer
    and not exists (
      select 1
      from public.branch_date_hours d
      where d.branch_id = p_branch_id
        and d.local_date = p_local_date
    );
$$;

-- The sole dentist: on a date with one-day hours, active branches may not overlap.
create function public.check_date_hours_overlap()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from (
      select distinct d.local_date
      from public.branch_date_hours d
      where d.local_date >= current_date - 1
    ) dates
    join public.branches a on a.active
    join public.branches b on b.active and a.id < b.id
    cross join lateral public.branch_windows(a.id, dates.local_date) x
    cross join lateral public.branch_windows(b.id, dates.local_date) y
    where x.open_local < y.close_local
      and y.open_local < x.close_local
  ) then
    raise exception 'Branch hours overlap on a date with one-day hours.' using errcode = '23P01';
  end if;
end;
$$;

create function public.guard_date_hours_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.check_date_hours_overlap();
  return null;
end;
$$;

create trigger branch_hours_date_overlap
after insert or update on public.branch_hours
for each statement execute function public.guard_date_hours_overlap();

create trigger branches_date_overlap
after update of active on public.branches
for each statement execute function public.guard_date_hours_overlap();

create or replace function public.get_available_slots(
  p_branch_id uuid,
  p_service_id uuid,
  p_local_date date,
  p_online_only boolean default true,
  p_exclude_appointment_id uuid default null
)
returns table (starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with config as (
    select
      b.time_zone,
      b.start_spacing_minutes,
      b.cleanup_minutes,
      bs.duration_minutes
    from public.branches b
    join public.branch_services bs
      on bs.branch_id = b.id
      and bs.service_id = p_service_id
    join public.services s on s.id = p_service_id
    where b.id = p_branch_id
      and b.active
      and s.active
      and (not p_online_only or bs.online_booking_enabled)
      and public.demo_access_allowed()
      and p_local_date between (now() at time zone b.time_zone)::date
        and (now() at time zone b.time_zone)::date + 60
  ),
  windows as (
    select w.open_local, w.close_local
    from public.branch_windows(p_branch_id, p_local_date) w
  ),
  generated as (
    select
      (slot_local at time zone c.time_zone) as slot_start,
      ((slot_local + make_interval(mins => c.duration_minutes + c.cleanup_minutes))
        at time zone c.time_zone) as slot_end
    from config c
    cross join windows w
    cross join lateral generate_series(
      p_local_date + w.open_local,
      p_local_date + w.close_local
        - make_interval(mins => c.duration_minutes + c.cleanup_minutes),
      make_interval(mins => c.start_spacing_minutes)
    ) as slot_local
  )
  select g.slot_start
  from generated g
  where not exists (
    select 1
    from public.closures c
    where c.branch_id = p_branch_id
      and c.local_date = p_local_date
  )
  and not exists (
    select 1
    from public.appointments a
    where a.branch_id = p_branch_id
      and a.status in ('pending', 'confirmed')
      and (p_exclude_appointment_id is null or a.id <> p_exclude_appointment_id)
      and tstzrange(a.starts_at, a.ends_at, '[)')
        && tstzrange(g.slot_start, g.slot_end, '[)')
  )
  order by g.slot_start;
$$;

create or replace function public.save_branch_timing(
  p_operation_key uuid,
  p_branch_id uuid,
  p_start_spacing_minutes integer,
  p_cleanup_minutes integer,
  p_hours jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_ids uuid[];
begin
  if not public.is_owner() then
    raise exception 'Only the owner may change clinic timing.' using errcode = '42501';
  end if;

  if p_start_spacing_minutes <= 0 or p_cleanup_minutes < 0 then
    raise exception 'Invalid timing values.' using errcode = '23514';
  end if;

  if jsonb_typeof(p_hours) <> 'array' then
    raise exception 'Branch hours must be a JSON array.' using errcode = '23514';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'spacing', p_start_spacing_minutes,
    'cleanup', p_cleanup_minutes,
    'hours', p_hours
  )::text);

  v_replay := public.begin_operation(
    'branch.timing:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_branch_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock(hashtext('clinic_schedule'));

  if not exists (select 1 from public.branches b where b.id = p_branch_id) then
    raise exception 'Branch not found.' using errcode = 'P0002';
  end if;

  delete from public.branch_hours where branch_id = p_branch_id;

  insert into public.branch_hours (branch_id, weekday, open_local, close_local)
  select p_branch_id, h.weekday, h.open_local, h.close_local
  from jsonb_to_recordset(p_hours)
    as h(weekday integer, open_local time, close_local time);

  -- Dates with one-day hours keep them; other dates use the new weekly hours.
  select array_agg(a.id order by a.starts_at) into v_ids
  from public.appointments a
  join public.branches b on b.id = a.branch_id
  where a.branch_id = p_branch_id
    and a.status in ('pending', 'confirmed')
    and a.starts_at > now()
    and not exists (
      select 1
      from public.branch_windows(a.branch_id, (a.starts_at at time zone b.time_zone)::date) w
      where (a.starts_at at time zone b.time_zone)::date
          = (a.ends_at at time zone b.time_zone)::date
        and (a.starts_at at time zone b.time_zone)::time >= w.open_local
        and (a.ends_at at time zone b.time_zone)::time <= w.close_local
    );

  perform public.raise_visit_conflicts(v_ids);

  update public.branches
  set start_spacing_minutes = p_start_spacing_minutes,
      cleanup_minutes = p_cleanup_minutes
  where id = p_branch_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'branch.timing_changed', p_branch_id);

  return p_branch_id;
end;
$$;

create function public.save_date_hours(
  p_operation_key uuid,
  p_branch_id uuid,
  p_local_date date,
  p_hours jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_time_zone text;
  v_ids uuid[];
begin
  if not public.is_owner() then
    raise exception 'Only the owner may change clinic timing.' using errcode = '42501';
  end if;

  if jsonb_typeof(p_hours) <> 'array' then
    raise exception 'Branch hours must be a JSON array.' using errcode = '23514';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'local_date', p_local_date,
    'hours', p_hours
  )::text);

  v_replay := public.begin_operation(
    'branch.date_hours:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_branch_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock(hashtext('clinic_schedule'));

  select b.time_zone into v_time_zone
  from public.branches b
  where b.id = p_branch_id;

  if not found then
    raise exception 'Branch not found.' using errcode = 'P0002';
  end if;

  if p_local_date < (now() at time zone v_time_zone)::date then
    raise exception 'One-day hours cannot be set in the past.' using errcode = '23514';
  end if;

  delete from public.branch_date_hours
  where branch_id = p_branch_id and local_date = p_local_date;

  insert into public.branch_date_hours (branch_id, local_date, open_local, close_local)
  select p_branch_id, p_local_date, h.open_local, h.close_local
  from jsonb_to_recordset(p_hours) as h(open_local time, close_local time);

  if exists (
    select 1
    from public.branch_date_hours x
    join public.branch_date_hours y
      on y.branch_id = x.branch_id and y.local_date = x.local_date and y.id > x.id
    where x.branch_id = p_branch_id
      and x.local_date = p_local_date
      and x.open_local < y.close_local
      and y.open_local < x.close_local
  ) then
    raise exception 'Branch hours overlap another open schedule.' using errcode = '23P01';
  end if;

  perform public.check_date_hours_overlap();

  -- Removing one-day hours restores weekly hours, which can also clash.
  if exists (
    select 1
    from public.branches a
    join public.branches other on other.active and other.id <> a.id
    cross join lateral public.branch_windows(a.id, p_local_date) x
    cross join lateral public.branch_windows(other.id, p_local_date) y
    where a.id = p_branch_id
      and a.active
      and x.open_local < y.close_local
      and y.open_local < x.close_local
  ) then
    raise exception 'Branch hours overlap another open schedule.' using errcode = '23P01';
  end if;

  select array_agg(a.id order by a.starts_at) into v_ids
  from public.appointments a
  where a.branch_id = p_branch_id
    and a.status in ('pending', 'confirmed')
    and a.starts_at > now()
    and (a.starts_at at time zone v_time_zone)::date = p_local_date
    and not exists (
      select 1
      from public.branch_windows(p_branch_id, p_local_date) w
      where (a.ends_at at time zone v_time_zone)::date = p_local_date
        and (a.starts_at at time zone v_time_zone)::time >= w.open_local
        and (a.ends_at at time zone v_time_zone)::time <= w.close_local
    );

  perform public.raise_visit_conflicts(v_ids);

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'branch.date_hours_changed', p_branch_id);

  return p_branch_id;
end;
$$;

revoke execute on function public.check_date_hours_overlap() from public, anon, authenticated;
revoke execute on function public.guard_date_hours_overlap() from public, anon, authenticated;
revoke execute on function public.save_date_hours(uuid, uuid, date, jsonb)
from public, anon, authenticated;
grant execute on function public.save_date_hours(uuid, uuid, date, jsonb) to authenticated;
