-- 0003: Appointments, closures, and affected-visit links

create extension if not exists btree_gist with schema extensions;

set search_path = public, extensions;

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  service_id uuid not null references public.services (id),
  status text not null check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'expired')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  patient_name text not null check (btrim(patient_name) <> ''),
  patient_phone text check (patient_phone is null or btrim(patient_phone) <> ''),
  patient_email text check (patient_email is null or btrim(patient_email) <> ''),
  source text not null check (source in ('guest', 'staff')),
  check (ends_at > starts_at),
  check (patient_phone is not null or patient_email is not null)
);

-- Pending and confirmed holds occupy a half-open interval at one branch.
alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (
    branch_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'));

create index appointments_branch_starts_at_idx
on public.appointments (branch_id, starts_at);

create index appointments_service_id_idx
on public.appointments (service_id);

create index appointments_pending_starts_at_idx
on public.appointments (starts_at)
where status = 'pending';

create table public.closures (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id),
  local_date date not null,
  unique (branch_id, local_date)
);

create table public.closure_impacts (
  closure_id uuid not null references public.closures (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  messenger_recorded_at timestamptz,
  messenger_recorded_by uuid references public.staff_profiles (user_id),
  primary key (closure_id, appointment_id),
  check ((messenger_recorded_at is null) = (messenger_recorded_by is null))
);

create index closure_impacts_appointment_id_idx
on public.closure_impacts (appointment_id);

-- An impact must join a closure and appointment on the same branch and local day.
create function public.validate_closure_impact()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  closure_branch_id uuid;
  closure_date date;
  appointment_branch_id uuid;
  appointment_starts_at timestamptz;
  branch_time_zone text;
begin
  select c.branch_id, c.local_date
  into closure_branch_id, closure_date
  from public.closures c
  where c.id = new.closure_id;

  select a.branch_id, a.starts_at
  into appointment_branch_id, appointment_starts_at
  from public.appointments a
  where a.id = new.appointment_id;

  if closure_branch_id is null or appointment_branch_id is null then
    raise exception 'Closure impact references a missing record.' using errcode = '23503';
  end if;

  if closure_branch_id <> appointment_branch_id then
    raise exception 'Closure and appointment must belong to the same branch.'
      using errcode = '23514';
  end if;

  select b.time_zone
  into branch_time_zone
  from public.branches b
  where b.id = closure_branch_id;

  if (appointment_starts_at at time zone branch_time_zone)::date <> closure_date then
    raise exception 'Appointment must fall on the closure local date.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger closure_impacts_validate
before insert or update of closure_id, appointment_id on public.closure_impacts
for each row execute function public.validate_closure_impact();

alter table public.appointments enable row level security;
alter table public.closures enable row level security;
alter table public.closure_impacts enable row level security;

grant select, insert, update on public.appointments to authenticated;
grant select, insert, delete on public.closures to authenticated;
grant select, insert, update on public.closure_impacts to authenticated;

-- Staff see and hold appointments only at assigned branches. Owner access is
-- included in has_branch_access; gate, inactive, and unregistered accounts fail.
create policy appointments_staff_read on public.appointments
for select to authenticated
using (public.has_branch_access(branch_id));

create policy appointments_staff_insert on public.appointments
for insert to authenticated
with check (public.has_branch_access(branch_id));

create policy appointments_staff_update on public.appointments
for update to authenticated
using (public.has_branch_access(branch_id))
with check (public.has_branch_access(branch_id));

create policy closures_staff_read on public.closures
for select to authenticated
using (public.has_branch_access(branch_id));

create policy closures_staff_insert on public.closures
for insert to authenticated
with check (public.has_branch_access(branch_id));

create policy closures_owner_delete on public.closures
for delete to authenticated
using (public.is_owner());

create policy closure_impacts_staff_read on public.closure_impacts
for select to authenticated
using (
  exists (
    select 1
    from public.closures c
    where c.id = closure_impacts.closure_id
      and public.has_branch_access(c.branch_id)
  )
);

create policy closure_impacts_staff_insert on public.closure_impacts
for insert to authenticated
with check (
  exists (
    select 1
    from public.closures c
    where c.id = closure_impacts.closure_id
      and public.has_branch_access(c.branch_id)
  )
);

create policy closure_impacts_staff_update on public.closure_impacts
for update to authenticated
using (
  exists (
    select 1
    from public.closures c
    where c.id = closure_impacts.closure_id
      and public.has_branch_access(c.branch_id)
  )
)
with check (
  exists (
    select 1
    from public.closures c
    where c.id = closure_impacts.closure_id
      and public.has_branch_access(c.branch_id)
  )
);
