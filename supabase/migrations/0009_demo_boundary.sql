-- 0009: Private demo database boundary
--
-- Dormant by default. A demo project lists its approved auth users and then
-- enables the boundary. Once enabled, the Data API denies anonymous and
-- unlisted authenticated access to clinic configuration, staff data and
-- public booking calls, independently of the web application allowlist.
-- Local and live projects leave the boundary disabled.

create table public.demo_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.demo_allowed_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.demo_settings enable row level security;
alter table public.demo_allowed_users enable row level security;

revoke all on public.demo_settings, public.demo_allowed_users
from public, anon, authenticated;

grant all on public.demo_settings, public.demo_allowed_users to service_role;

insert into public.demo_settings (singleton, enabled) values (true, false);

-- True only while the private demo boundary is switched on for this project.
create function public.demo_boundary_enabled()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.enabled from public.demo_settings s where s.singleton),
    false
  );
$$;

-- Normal environments allow everyone. An enabled demo allows service-role
-- work and explicitly listed auth users, and denies everyone else.
create function public.demo_access_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not public.demo_boundary_enabled()
    or coalesce(auth.role(), '') = 'service_role'
    or exists (
      select 1
      from public.demo_allowed_users u
      where u.user_id = auth.uid()
    );
$$;

revoke execute on function public.demo_boundary_enabled() from public, anon, authenticated;
revoke execute on function public.demo_access_allowed() from public, anon, authenticated;
grant execute on function public.demo_access_allowed() to anon, authenticated;

-- Staff authorization also honors the demo allowlist, so an unlisted staff
-- account cannot use branch reads or protected staff actions in the demo.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.demo_access_allowed()
    and exists (
      select 1
      from public.staff_profiles p
      where p.user_id = auth.uid()
        and p.role = 'owner'
        and p.active
        and not p.password_change_required
    );
$$;

create or replace function public.has_branch_access(target_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.demo_access_allowed()
    and exists (
      select 1
      from public.staff_profiles p
      where p.user_id = auth.uid()
        and p.active
        and not p.password_change_required
        and (
          p.role = 'owner'
          or exists (
            select 1
            from public.staff_branches sb
            where sb.user_id = p.user_id
              and sb.branch_id = target_branch_id
          )
        )
    );
$$;

-- Public clinic configuration is readable only when the demo boundary allows
-- the caller. The active-row checks remain in place for normal environments.
drop policy if exists branches_public_read on public.branches;
create policy branches_public_read on public.branches
for select to anon, authenticated
using (public.demo_access_allowed() and active);

drop policy if exists services_public_read on public.services;
create policy services_public_read on public.services
for select to anon, authenticated
using (public.demo_access_allowed() and active);

drop policy if exists branch_services_public_read on public.branch_services;
create policy branch_services_public_read on public.branch_services
for select to anon, authenticated
using (
  public.demo_access_allowed()
  and online_booking_enabled
  and exists (
    select 1 from public.branches b
    where b.id = branch_services.branch_id and b.active
  )
  and exists (
    select 1 from public.services s
    where s.id = branch_services.service_id and s.active
  )
);

drop policy if exists branch_hours_public_read on public.branch_hours;
create policy branch_hours_public_read on public.branch_hours
for select to anon, authenticated
using (
  public.demo_access_allowed()
  and exists (
    select 1 from public.branches b
    where b.id = branch_hours.branch_id and b.active
  )
);

-- Services were readable by every authenticated account. Keep that behavior
-- outside the demo, but require the demo allowlist when it is enabled.
drop policy if exists services_authenticated_read on public.services;
create policy services_authenticated_read on public.services
for select to authenticated
using (public.demo_access_allowed());

-- A staff member can still read their own profile and assignments only when
-- the demo boundary allows them.
drop policy if exists staff_profiles_read_own on public.staff_profiles;
create policy staff_profiles_read_own on public.staff_profiles
for select to authenticated
using (public.demo_access_allowed() and user_id = auth.uid());

drop policy if exists staff_branches_read_own on public.staff_branches;
create policy staff_branches_read_own on public.staff_branches
for select to authenticated
using (public.demo_access_allowed() and user_id = auth.uid());

-- Public availability stays callable in normal environments. In the demo it
-- returns no rows unless the caller is on the allowlist.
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
    select h.open_local, h.close_local
    from public.branch_hours h
    where h.branch_id = p_branch_id
      and h.weekday = extract(isodow from p_local_date)::integer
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

-- The permission check runs before validation, replay or any write.
create or replace function public.request_guest_appointment(
  p_operation_key uuid,
  p_branch_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_digest text;
  v_replay uuid;
  v_time_zone text;
  v_duration integer;
  v_cleanup integer;
  v_online boolean;
  v_local_date date;
begin
  if not public.demo_access_allowed() then
    raise exception 'Demo access is restricted.' using errcode = '42501';
  end if;

  if btrim(coalesce(p_patient_name, '')) = '' then
    raise exception 'A patient name is required.' using errcode = '23514';
  end if;

  if btrim(coalesce(p_patient_phone, '')) = ''
     and btrim(coalesce(p_patient_email, '')) = '' then
    raise exception 'A phone number or email address is required.' using errcode = '23514';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'service', p_service_id,
    'starts_at', p_starts_at,
    'name', p_patient_name,
    'phone', p_patient_phone,
    'email', p_patient_email
  )::text);

  v_replay := public.begin_operation('booking.guest', p_operation_key, v_digest, v_id);
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select b.time_zone, bs.duration_minutes, b.cleanup_minutes, bs.online_booking_enabled
  into v_time_zone, v_duration, v_cleanup, v_online
  from public.branches b
  join public.branch_services bs
    on bs.branch_id = b.id
    and bs.service_id = p_service_id
  join public.services s on s.id = p_service_id
  where b.id = p_branch_id
    and b.active
    and s.active;

  if not found then
    raise exception 'This branch or service is not available.' using errcode = '23514';
  end if;

  if not v_online then
    raise exception 'This service is not open for online booking.' using errcode = '23514';
  end if;

  v_local_date := (p_starts_at at time zone v_time_zone)::date;
  perform public.lock_branch_dates(p_branch_id, array[v_local_date]);
  perform public.expire_branch_date(p_branch_id, v_local_date, v_time_zone);

  if not exists (
    select 1
    from public.get_available_slots(p_branch_id, p_service_id, v_local_date, true, null) s
    where s.starts_at = p_starts_at
  ) then
    raise exception 'The requested time is no longer available.' using errcode = '23514';
  end if;

  insert into public.appointments (
    id, branch_id, service_id, status, starts_at, ends_at,
    patient_name, patient_phone, patient_email, source
  )
  values (
    v_id,
    p_branch_id,
    p_service_id,
    'pending',
    p_starts_at,
    p_starts_at + make_interval(mins => v_duration + v_cleanup),
    p_patient_name,
    nullif(btrim(p_patient_phone), ''),
    nullif(btrim(p_patient_email), ''),
    'guest'
  );

  insert into public.audit_events (branch_id, actor_kind, operation, subject_id)
  values (p_branch_id, 'guest', 'appointment.requested', v_id);

  return v_id;
end;
$$;
