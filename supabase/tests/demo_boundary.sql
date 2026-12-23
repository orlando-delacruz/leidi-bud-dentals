begin;

create extension if not exists pgtap with schema extensions;

select plan(22);

-- Synthetic clinic with open hours every day so availability is predictable.
insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('e0000000-0000-4000-8000-000000000001', 'Demo Boundary A', 'Asia/Manila', true, 15, 10),
  ('e0000000-0000-4000-8000-000000000002', 'Demo Boundary B', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('e0000000-0000-4000-8000-000000000003', 'Demo Boundary Service', 'Demo Boundary Service', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values (
  'e0000000-0000-4000-8000-000000000001',
  'e0000000-0000-4000-8000-000000000003',
  30,
  true
);

insert into public.branch_hours (branch_id, weekday, open_local, close_local)
select 'e0000000-0000-4000-8000-000000000001', weekday, '09:00', '17:00'
from generate_series(1, 7) as weekday;

insert into auth.users (id, email)
values
  ('e0000000-0000-4000-8000-000000000004', 'demo-allowed@example.test'),
  ('e0000000-0000-4000-8000-000000000005', 'demo-outsider@example.test'),
  ('e0000000-0000-4000-8000-000000000006', 'demo-unlisted-staff@example.test'),
  ('e0000000-0000-4000-8000-000000000007', 'demo-allowed-staff@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values
  ('e0000000-0000-4000-8000-000000000006', 'staff', false, true),
  ('e0000000-0000-4000-8000-000000000007', 'owner', false, true);

insert into public.staff_branches (user_id, branch_id)
values (
  'e0000000-0000-4000-8000-000000000006',
  'e0000000-0000-4000-8000-000000000001'
);

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values (
  'e0000000-0000-4000-8000-000000000009',
  'e0000000-0000-4000-8000-000000000001',
  'e0000000-0000-4000-8000-000000000003',
  'confirmed',
  '2027-03-01 01:00+00',
  '2027-03-01 01:30+00',
  'Fake Boundary Patient',
  '+639000000112',
  null,
  'staff'
);

select is(
  (select enabled from public.demo_settings),
  false,
  'the demo boundary starts disabled'
);

-- Normal behavior before the demo boundary is switched on.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select is(
  (
    select count(*)
    from public.branches
    where id = 'e0000000-0000-4000-8000-000000000001'
  ),
  1::bigint,
  'anonymous visitors can read active clinic configuration while the boundary is off'
);

select isnt_empty(
  $sql$
    select *
    from public.get_available_slots(
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      ((now() at time zone 'Asia/Manila')::date + 30)
    )
  $sql$,
  'anonymous visitors can see availability while the boundary is off'
);

reset role;

update public.demo_settings
set enabled = true,
    updated_at = now();

insert into public.demo_allowed_users (user_id)
values
  ('e0000000-0000-4000-8000-000000000004'),
  ('e0000000-0000-4000-8000-000000000007');

-- Anonymous direct access is denied once the boundary is on.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select is(
  (select count(*) from public.branches),
  0::bigint,
  'anonymous visitors cannot read branch configuration in the demo'
);

select is(
  (select count(*) from public.services),
  0::bigint,
  'anonymous visitors cannot read services in the demo'
);

select is(
  (
    select count(*)
    from public.get_available_slots(
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      ((now() at time zone 'Asia/Manila')::date + 30)
    )
  ),
  0::bigint,
  'anonymous visitors cannot read availability in the demo'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      'e0000000-0000-4000-8000-000000000008',
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      (
        ((now() at time zone 'Asia/Manila')::date + 30)::timestamp
          at time zone 'Asia/Manila'
      ),
      'Fake Anonymous Booking',
      '+639000000111',
      null
    )
  $sql$,
  '42501',
  'Demo access is restricted.',
  'anonymous visitors cannot request an appointment in the demo'
);

reset role;

-- A signed-in account that is not on the allowlist is still denied.
select set_config(
  'request.jwt.claims',
  '{"sub":"e0000000-0000-4000-8000-000000000005","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.branches),
  0::bigint,
  'an uninvited signed-in account cannot read branch configuration in the demo'
);

select is(
  (select count(*) from public.services),
  0::bigint,
  'an uninvited signed-in account cannot read services in the demo'
);

select is(
  (
    select count(*)
    from public.get_available_slots(
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      ((now() at time zone 'Asia/Manila')::date + 30)
    )
  ),
  0::bigint,
  'an uninvited signed-in account cannot read availability in the demo'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      'e0000000-0000-4000-8000-000000000011',
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      (
        ((now() at time zone 'Asia/Manila')::date + 30)::timestamp
          at time zone 'Asia/Manila'
      ),
      'Fake Outsider Booking',
      '+639000000114',
      null
    )
  $sql$,
  '42501',
  'Demo access is restricted.',
  'an uninvited signed-in account cannot request an appointment in the demo'
);

reset role;

-- A staff profile alone is not enough when the account is not on the list.
select set_config(
  'request.jwt.claims',
  '{"sub":"e0000000-0000-4000-8000-000000000006","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  public.has_branch_access('e0000000-0000-4000-8000-000000000001'),
  false,
  'an unlisted staff account has no branch access in the demo'
);

select is(
  (
    select count(*)
    from public.appointments
    where id = 'e0000000-0000-4000-8000-000000000009'
  ),
  0::bigint,
  'an unlisted staff account cannot read branch appointments in the demo'
);

reset role;

-- An allowed non-staff tester can read the public clinic and book.
select set_config(
  'request.jwt.claims',
  '{"sub":"e0000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);
set local role authenticated;

select cmp_ok(
  (select count(*) from public.branches where active),
  '>',
  0::bigint,
  'an allowed demo user can read active branches'
);

select cmp_ok(
  (select count(*) from public.services where active),
  '>',
  0::bigint,
  'an allowed demo user can read active services'
);

select isnt_empty(
  $sql$
    select *
    from public.get_available_slots(
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      ((now() at time zone 'Asia/Manila')::date + 30)
    )
  $sql$,
  'an allowed demo user can read availability'
);

select lives_ok(
  $sql$
    select public.request_guest_appointment(
      'e0000000-0000-4000-8000-000000000010',
      'e0000000-0000-4000-8000-000000000001',
      'e0000000-0000-4000-8000-000000000003',
      (
        select min(s.starts_at)
        from public.get_available_slots(
          'e0000000-0000-4000-8000-000000000001',
          'e0000000-0000-4000-8000-000000000003',
          ((now() at time zone 'Asia/Manila')::date + 30)
        ) s
      ),
      'Fake Demo Boundary Booking',
      '+639000000113',
      null
    )
  $sql$,
  'an allowed demo user can request a guest appointment'
);

reset role;

select is(
  (
    select count(*)
    from public.appointments
    where patient_name = 'Fake Demo Boundary Booking'
      and source = 'guest'
  ),
  1::bigint,
  'the allowed demo booking is stored'
);

select is(
  (
    select count(*)
    from public.audit_events e
    join public.appointments a on a.id = e.subject_id
    where a.patient_name = 'Fake Demo Boundary Booking'
      and e.operation = 'appointment.requested'
  ),
  1::bigint,
  'the allowed demo booking is audited'
);

-- An allowed staff owner keeps normal branch and calendar access.
select set_config(
  'request.jwt.claims',
  '{"sub":"e0000000-0000-4000-8000-000000000007","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  public.has_branch_access('e0000000-0000-4000-8000-000000000001'),
  true,
  'an allowed staff owner keeps branch access in the demo'
);

select is(
  (
    select count(*)
    from public.appointments
    where id = 'e0000000-0000-4000-8000-000000000009'
  ),
  1::bigint,
  'an allowed staff owner can read branch appointments in the demo'
);

reset role;

-- Trusted service-role work is not blocked by the demo boundary.
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
set local role service_role;

select cmp_ok(
  (select count(*) from public.branches),
  '>',
  0::bigint,
  'service-role work still reads clinic configuration in the demo'
);

reset role;

select * from finish();
rollback;
