-- 0002: Staff accounts, branch membership, and protected access rules

create table public.staff_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  password_change_required boolean not null default true,
  active boolean not null default true
);

create table public.staff_branches (
  user_id uuid not null references public.staff_profiles (user_id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete cascade,
  primary key (user_id, branch_id)
);

create index staff_branches_branch_id_idx on public.staff_branches (branch_id);

-- Security-definer helpers keep policy checks out of recursive RLS evaluation.
-- A staff member must be active and past the temporary-password gate.
create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_profiles p
    where p.user_id = auth.uid()
      and p.role = 'owner'
      and p.active
      and not p.password_change_required
  );
$$;

create function public.has_branch_access(target_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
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

revoke execute on function public.is_owner() from public, anon, authenticated;
revoke execute on function public.has_branch_access(uuid) from public, anon, authenticated;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.has_branch_access(uuid) to authenticated;

alter table public.staff_profiles enable row level security;
alter table public.staff_branches enable row level security;

grant select, insert, update, delete
on public.staff_profiles, public.staff_branches
to authenticated;

grant insert, update, delete
on public.branches, public.services, public.branch_services, public.branch_hours
to authenticated;

-- Staff see their own account and assignments; the owner manages every account.
create policy staff_profiles_read_own on public.staff_profiles
for select to authenticated
using (user_id = auth.uid());

create policy staff_profiles_owner_all on public.staff_profiles
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy staff_branches_read_own on public.staff_branches
for select to authenticated
using (user_id = auth.uid());

create policy staff_branches_owner_all on public.staff_branches
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

-- The owner manages configuration. Assigned staff may read their branch settings,
-- including inactive branches and offline offerings needed by the staff calendar.
create policy branches_staff_read on public.branches
for select to authenticated
using (public.has_branch_access(id));

create policy branches_owner_all on public.branches
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy services_authenticated_read on public.services
for select to authenticated
using (true);

create policy services_owner_all on public.services
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy branch_services_staff_read on public.branch_services
for select to authenticated
using (public.has_branch_access(branch_id));

create policy branch_services_owner_all on public.branch_services
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy branch_hours_staff_read on public.branch_hours
for select to authenticated
using (public.has_branch_access(branch_id));

create policy branch_hours_owner_all on public.branch_hours
for all to authenticated
using (public.is_owner())
with check (public.is_owner());
