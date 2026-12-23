begin;

create extension if not exists pgtap with schema extensions;

select plan(26);

-- Synthetic clinic: two active branches, one service, and five staff accounts.
insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Branch B', 'Asia/Manila', true, 15, 10),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Branch C', 'Asia/Manila', false, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 30, true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 45, true);

insert into auth.users (id, email)
values
  ('00000000-0000-4000-8000-000000000001', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'staff-a@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'staff-b@example.test'),
  ('00000000-0000-4000-8000-000000000004', 'gate@example.test'),
  ('00000000-0000-4000-8000-000000000005', 'inactive@example.test'),
  ('00000000-0000-4000-8000-000000000006', 'outsider@example.test'),
  ('00000000-0000-4000-8000-000000000007', 'new-staff@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values
  ('00000000-0000-4000-8000-000000000001', 'owner', false, true),
  ('00000000-0000-4000-8000-000000000002', 'staff', false, true),
  ('00000000-0000-4000-8000-000000000003', 'staff', false, true),
  ('00000000-0000-4000-8000-000000000004', 'staff', true, true),
  ('00000000-0000-4000-8000-000000000005', 'staff', false, false);

insert into public.staff_branches (user_id, branch_id)
values
  ('00000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('00000000-0000-4000-8000-000000000003', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  ('00000000-0000-4000-8000-000000000004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('00000000-0000-4000-8000-000000000005', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values
  (
    'a1111111-1111-4111-8111-111111111111',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-04 01:00+00',
    '2027-01-04 01:40+00',
    'Fake A',
    '+639000000001',
    null,
    'staff'
  ),
  (
    'b2222222-2222-4222-8222-222222222222',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-05 01:00+00',
    '2027-01-05 01:40+00',
    'Fake B',
    null,
    'fake-b@example.test',
    'guest'
  );

insert into public.closures (id, branch_id, local_date)
values
  ('c1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2027-01-04'),
  ('c2222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '2027-01-05');

-- Signed-out visitors cannot read protected records or write directly.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select is(
  (select count(*) from public.appointments),
  0::bigint,
  'signed-out visitors see zero appointments'
);

select is(
  (select count(*) from public.staff_profiles),
  0::bigint,
  'signed-out visitors see zero staff profiles'
);

select is(
  (select count(*) from public.closures),
  0::bigint,
  'signed-out visitors see zero closures'
);

select is(
  (select count(*) from public.branches),
  2::bigint,
  'signed-out visitors see only active branches'
);

select throws_ok(
  $sql$
    insert into public.branches (
      id, name, time_zone, active, start_spacing_minutes, cleanup_minutes
    )
    values (
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      'Public Branch',
      'Asia/Manila',
      true,
      15,
      10
    )
  $sql$,
  '42501',
  null::text,
  'signed-out visitors cannot create branches'
);

select is_empty(
  $sql$
    update public.branches
    set name = 'Public Branch'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    returning id
  $sql$,
  'signed-out visitors cannot change branch settings'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a4444444-4444-4444-8444-444444444444',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'pending',
      '2027-01-04 02:00+00',
      '2027-01-04 02:30+00',
      'Intruder',
      '+639000000099',
      null,
      'guest'
    )
  $sql$,
  '42501',
  null::text,
  'signed-out visitors cannot create appointments'
);

reset role;

-- Branch A staff can read and write only Branch A records.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.appointments),
  1::bigint,
  'branch staff see only their branch appointments'
);

select is(
  (select count(*) from public.appointments
   where branch_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  0::bigint,
  'branch staff cannot see another branch appointment'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'b4444444-4444-4444-8444-444444444444',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-05 02:00+00',
      '2027-01-05 02:30+00',
      'Wrong Branch',
      '+639000000098',
      null,
      'staff'
    )
  $sql$,
  '42501',
  null::text,
  'branch staff cannot create appointments at another branch'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a3333333-3333-4333-8333-333333333333',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 02:00+00',
      '2027-01-04 02:30+00',
      'Fake A Two',
      '+639000000002',
      null,
      'staff'
    )
  $sql$,
  '42501',
  null::text,
  'branch staff cannot write appointments directly'
);

select is(
  (select count(*) from public.closures),
  1::bigint,
  'branch staff see only their branch closures'
);

select throws_ok(
  $sql$
    insert into public.closures (id, branch_id, local_date)
    values (
      'c3333333-3333-4333-8333-333333333333',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '2027-01-05'
    )
  $sql$,
  '42501',
  null::text,
  'branch staff cannot close another branch'
);

select is(
  (select count(*) from public.staff_profiles),
  1::bigint,
  'branch staff see only their own staff profile'
);

select results_eq(
  $sql$ select user_id from public.staff_profiles $sql$,
  $sql$ values ('00000000-0000-4000-8000-000000000002'::uuid) $sql$,
  'branch staff profile row is their own'
);

select throws_ok(
  $sql$
    update public.appointments
    set status = 'cancelled'
    where id = 'b2222222-2222-4222-8222-222222222222'
  $sql$,
  '42501',
  null::text,
  'branch staff cannot change appointments directly'
);

select is_empty(
  $sql$
    update public.branches
    set name = 'Branch A changed'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    returning id
  $sql$,
  'branch staff cannot change branch settings'
);

reset role;

-- The owner reaches every branch and manages accounts and settings.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.appointments),
  2::bigint,
  'the owner sees appointments across all branches'
);

select is(
  (select count(*) from public.closures),
  2::bigint,
  'the owner sees closures across all branches'
);

select is(
  (select count(*) from public.staff_profiles),
  5::bigint,
  'the owner sees every staff profile'
);

select results_eq(
  $sql$
    update public.branches
    set name = 'Branch A'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    returning id
  $sql$,
  $sql$ values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid) $sql$,
  'the owner can change branch settings'
);

select lives_ok(
  $sql$
    insert into public.staff_profiles (user_id, role, password_change_required, active)
    values (
      '00000000-0000-4000-8000-000000000007',
      'staff',
      true,
      true
    )
  $sql$,
  'the owner can create staff profiles'
);

reset role;

-- Temporary-password, inactive, and unregistered accounts are denied.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.appointments),
  0::bigint,
  'staff with a temporary password see zero appointments'
);

select is(
  (select count(*) from public.closures),
  0::bigint,
  'staff with a temporary password see zero closures'
);

reset role;

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.appointments),
  0::bigint,
  'inactive staff see zero appointments'
);

reset role;

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.appointments),
  0::bigint,
  'authenticated users without a staff profile see zero appointments'
);

reset role;

select * from finish();
rollback;
