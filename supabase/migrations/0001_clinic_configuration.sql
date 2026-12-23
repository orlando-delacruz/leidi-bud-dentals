-- 0001: Clinic configuration
-- Branches, services, branch offerings and weekly hours, with public read rules.

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  time_zone text not null check (btrim(time_zone) <> ''),
  active boolean not null default true,
  start_spacing_minutes integer not null check (start_spacing_minutes > 0),
  cleanup_minutes integer not null check (cleanup_minutes >= 0)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (btrim(name_en) <> ''),
  name_tl text not null check (btrim(name_tl) <> ''),
  duration_minutes integer not null check (duration_minutes > 0),
  active boolean not null default true
);

create table public.branch_services (
  branch_id uuid not null references public.branches (id) on delete cascade,
  service_id uuid not null references public.services (id) on delete cascade,
  duration_minutes integer not null check (duration_minutes > 0),
  online_booking_enabled boolean not null default false,
  primary key (branch_id, service_id)
);

create index branch_services_service_id_idx on public.branch_services (service_id);

create table public.branch_hours (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  weekday integer not null check (weekday between 1 and 7),
  open_local time not null,
  close_local time not null,
  check (open_local < close_local)
);

create index branch_hours_branch_weekday_idx on public.branch_hours (branch_id, weekday);

-- A branch must point at a real IANA zone; scheduling depends on it.
create function public.validate_branch_time_zone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.time_zone) then
    raise exception 'Invalid IANA time zone: %', new.time_zone using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger branches_validate_time_zone
before insert or update of time_zone on public.branches
for each row execute function public.validate_branch_time_zone();

-- Weekly hours may not overlap. While Yenyen is the sole dentist, active
-- branches may not be open at the same time either. The advisory key keeps
-- concurrent schedule edits serialized; transaction routines must reuse it.
create function public.check_branch_hours_overlap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.open_local >= new.close_local then
    raise exception 'Branch hours must close after they open.' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtext('clinic_schedule'));

  if exists (
    select 1
    from public.branch_hours h
    join public.branches existing_branch on existing_branch.id = h.branch_id
    join public.branches new_branch on new_branch.id = new.branch_id
    where h.weekday = new.weekday
      and h.id <> new.id
      and (
        h.branch_id = new.branch_id
        or (existing_branch.active and new_branch.active)
      )
      and tsrange(date '2000-01-01' + h.open_local, date '2000-01-01' + h.close_local)
          && tsrange(date '2000-01-01' + new.open_local, date '2000-01-01' + new.close_local)
  ) then
    raise exception 'Branch hours overlap another open schedule.' using errcode = '23P01';
  end if;

  return new;
end;
$$;

create trigger branch_hours_no_overlap
before insert or update of branch_id, weekday, open_local, close_local
on public.branch_hours
for each row execute function public.check_branch_hours_overlap();

-- Activating a branch must not create overlapping hours with an active branch.
create function public.check_branch_activation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('clinic_schedule'));

  if exists (
    select 1
    from public.branch_hours mine
    join public.branch_hours other on other.weekday = mine.weekday
    join public.branches other_branch on other_branch.id = other.branch_id
    where mine.branch_id = new.id
      and other.branch_id <> new.id
      and other_branch.active
      and tsrange(date '2000-01-01' + mine.open_local, date '2000-01-01' + mine.close_local)
          && tsrange(date '2000-01-01' + other.open_local, date '2000-01-01' + other.close_local)
  ) then
    raise exception 'Branch hours overlap an active branch.' using errcode = '23P01';
  end if;

  return new;
end;
$$;

create trigger branches_check_activation
before update of active on public.branches
for each row
when (new.active and not old.active)
execute function public.check_branch_activation();

alter table public.branches enable row level security;
alter table public.services enable row level security;
alter table public.branch_services enable row level security;
alter table public.branch_hours enable row level security;

grant select on public.branches, public.services, public.branch_services, public.branch_hours
to anon, authenticated;

-- Signed-out visitors may see active clinic configuration, never inactive rows.
create policy branches_public_read on public.branches
for select to anon, authenticated
using (active);

create policy services_public_read on public.services
for select to anon, authenticated
using (active);

create policy branch_services_public_read on public.branch_services
for select to anon, authenticated
using (
  online_booking_enabled
  and exists (
    select 1 from public.branches b
    where b.id = branch_services.branch_id and b.active
  )
  and exists (
    select 1 from public.services s
    where s.id = branch_services.service_id and s.active
  )
);

create policy branch_hours_public_read on public.branch_hours
for select to anon, authenticated
using (
  exists (
    select 1 from public.branches b
    where b.id = branch_hours.branch_id and b.active
  )
);
