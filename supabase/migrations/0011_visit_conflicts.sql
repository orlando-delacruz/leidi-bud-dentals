-- 0011: Settings changes must not break saved visits.
-- A refused change raises LB001 with the affected appointment ids in DETAIL.
-- Longer visits or cleanup that still fit extend the reserved time.

create function public.raise_visit_conflicts(p_ids uuid[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(cardinality(p_ids), 0) > 0 then
    raise exception 'This change conflicts with saved visits.'
      using errcode = 'LB001', detail = to_jsonb(p_ids)::text;
  end if;
end;
$$;

-- The opening windows of one branch on one local date.
create function public.branch_windows(p_branch_id uuid, p_local_date date)
returns table (open_local time, close_local time)
language sql
stable
security definer
set search_path = ''
as $$
  select h.open_local, h.close_local
  from public.branch_hours h
  where h.branch_id = p_branch_id
    and h.weekday = extract(isodow from p_local_date)::integer;
$$;

-- Applies the current length and cleanup time to future visits of one branch.
create function public.apply_visit_lengths(p_branch_id uuid, p_service_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  with proposed as (
    select a.id, a.starts_at,
      a.starts_at + make_interval(mins => bs.duration_minutes + b.cleanup_minutes) as new_end,
      b.time_zone
    from public.appointments a
    join public.branches b on b.id = a.branch_id
    join public.branch_services bs
      on bs.branch_id = a.branch_id and bs.service_id = a.service_id
    where a.branch_id = p_branch_id
      and (p_service_id is null or a.service_id = p_service_id)
      and a.status in ('pending', 'confirmed')
      and a.starts_at > now()
      and a.starts_at + make_interval(mins => bs.duration_minutes + b.cleanup_minutes) > a.ends_at
  )
  select array_agg(p.id order by p.starts_at)
  into v_ids
  from proposed p
  where not exists (
      select 1
      from public.branch_windows(p_branch_id, (p.starts_at at time zone p.time_zone)::date) w
      where (p.starts_at at time zone p.time_zone)::date
          = (p.new_end at time zone p.time_zone)::date
        and (p.starts_at at time zone p.time_zone)::time >= w.open_local
        and (p.new_end at time zone p.time_zone)::time <= w.close_local
    )
    or exists (
      select 1
      from public.appointments other
      where other.branch_id = p_branch_id
        and other.id <> p.id
        and other.status in ('pending', 'confirmed')
        and other.starts_at >= p.starts_at
        and other.starts_at < p.new_end
    );

  perform public.raise_visit_conflicts(v_ids);

  update public.appointments a
  set ends_at = a.starts_at + make_interval(mins => bs.duration_minutes + b.cleanup_minutes)
  from public.branches b, public.branch_services bs
  where a.branch_id = p_branch_id
    and b.id = a.branch_id
    and bs.branch_id = a.branch_id
    and bs.service_id = a.service_id
    and (p_service_id is null or a.service_id = p_service_id)
    and a.status in ('pending', 'confirmed')
    and a.starts_at > now()
    and a.starts_at + make_interval(mins => bs.duration_minutes + b.cleanup_minutes) > a.ends_at;
end;
$$;

-- Serializes the change against bookings, which hold this lock shared.
create function public.lock_clinic_schedule()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('clinic_schedule'));
  return new;
end;
$$;

create function public.guard_branch_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if new.time_zone <> old.time_zone or (old.active and not new.active) then
    select array_agg(a.id order by a.starts_at) into v_ids
    from public.appointments a
    where a.branch_id = new.id
      and a.status in ('pending', 'confirmed')
      and a.starts_at > now();

    perform public.raise_visit_conflicts(v_ids);
  end if;

  if new.cleanup_minutes > old.cleanup_minutes then
    perform public.apply_visit_lengths(new.id);
  end if;

  return null;
end;
$$;

create function public.guard_offering_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.duration_minutes > old.duration_minutes then
    perform public.apply_visit_lengths(new.branch_id, new.service_id);
  end if;

  return null;
end;
$$;

create function public.guard_service_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if old.active and not new.active then
    select array_agg(a.id order by a.starts_at) into v_ids
    from public.appointments a
    where a.service_id = new.id
      and a.status in ('pending', 'confirmed')
      and a.starts_at > now();

    perform public.raise_visit_conflicts(v_ids);
  end if;

  return null;
end;
$$;

create trigger branches_lock_schedule
before update of time_zone, active, cleanup_minutes on public.branches
for each row execute function public.lock_clinic_schedule();
create trigger branches_guard_visits
after update of time_zone, active, cleanup_minutes on public.branches
for each row execute function public.guard_branch_change();

create trigger branch_services_lock_schedule
before update of duration_minutes on public.branch_services
for each row execute function public.lock_clinic_schedule();
create trigger branch_services_guard_visits
after update of duration_minutes on public.branch_services
for each row execute function public.guard_offering_change();

create trigger services_lock_schedule
before update of active on public.services
for each row execute function public.lock_clinic_schedule();
create trigger services_guard_visits
after update of active on public.services
for each row execute function public.guard_service_change();

revoke execute on function public.raise_visit_conflicts(uuid[]) from public, anon, authenticated;
revoke execute on function public.branch_windows(uuid, date) from public, anon, authenticated;
revoke execute on function public.apply_visit_lengths(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.lock_clinic_schedule() from public, anon, authenticated;
revoke execute on function public.guard_branch_change() from public, anon, authenticated;
revoke execute on function public.guard_offering_change() from public, anon, authenticated;
revoke execute on function public.guard_service_change() from public, anon, authenticated;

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

  select array_agg(a.id order by a.starts_at) into v_ids
  from public.appointments a
  join public.branches b on b.id = a.branch_id
  where a.branch_id = p_branch_id
    and a.status in ('pending', 'confirmed')
    and a.starts_at > now()
    and not exists (
      select 1
      from jsonb_to_recordset(p_hours)
        as h(weekday integer, open_local time, close_local time)
      where h.weekday = extract(isodow from (a.starts_at at time zone b.time_zone))::integer
        and (a.starts_at at time zone b.time_zone)::date
          = (a.ends_at at time zone b.time_zone)::date
        and (a.starts_at at time zone b.time_zone)::time >= h.open_local
        and (a.ends_at at time zone b.time_zone)::time <= h.close_local
    );

  perform public.raise_visit_conflicts(v_ids);

  delete from public.branch_hours where branch_id = p_branch_id;

  insert into public.branch_hours (branch_id, weekday, open_local, close_local)
  select p_branch_id, h.weekday, h.open_local, h.close_local
  from jsonb_to_recordset(p_hours)
    as h(weekday integer, open_local time, close_local time);

  update public.branches
  set start_spacing_minutes = p_start_spacing_minutes,
      cleanup_minutes = p_cleanup_minutes
  where id = p_branch_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'branch.timing_changed', p_branch_id);

  return p_branch_id;
end;
$$;
