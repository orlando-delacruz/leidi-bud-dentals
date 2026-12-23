begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

-- Unique fixtures keep message counts isolated from other local tests.
insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('d0000000-0000-4000-8000-000000000001', 'Realtime A', 'Asia/Manila', true, 15, 10),
  ('d0000000-0000-4000-8000-000000000002', 'Realtime B', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('d0000000-0000-4000-8000-000000000003', 'Realtime Service', 'Realtime Service', 30, true);

insert into auth.users (id, email)
values
  ('d0000000-0000-4000-8000-000000000004', 'realtime-owner@example.test'),
  ('d0000000-0000-4000-8000-000000000005', 'realtime-staff@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values
  ('d0000000-0000-4000-8000-000000000004', 'owner', false, true),
  ('d0000000-0000-4000-8000-000000000005', 'staff', false, true);

insert into public.staff_branches (user_id, branch_id)
values ('d0000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000001');

-- Realtime messages are append-only outside these test transactions, so clear
-- any prior run's signals for the isolated topics before counting.
delete from realtime.messages
where topic in (
  'branch:d0000000-0000-4000-8000-000000000001',
  'branch:d0000000-0000-4000-8000-000000000002'
);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'no branch signal exists before a calendar change'
);

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values (
  'd0000000-0000-4000-8000-000000000006',
  'd0000000-0000-4000-8000-000000000001',
  'd0000000-0000-4000-8000-000000000003',
  'confirmed',
  '2027-01-04 01:00+00',
  '2027-01-04 01:30+00',
  'Private Patient',
  '+639000000901',
  null,
  'staff'
);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
  ),
  1::bigint,
  'an appointment insert broadcasts one signal'
);

select is(
  (
    select event
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
    order by inserted_at desc
    limit 1
  ),
  'calendar-changed',
  'the signal uses the calendar event name'
);

select is(
  (
    select private
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
    order by inserted_at desc
    limit 1
  ),
  true,
  'the signal is private'
);

select is(
  (
    select payload - 'id'
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
    order by inserted_at desc
    limit 1
  ),
  jsonb_build_object(
    'branchId', 'd0000000-0000-4000-8000-000000000001',
    'date', '2027-01-04',
    'operation', 'insert'
  ),
  'the signal contains only branch, local date and operation'
);

update public.appointments
set status = 'cancelled'
where id = 'd0000000-0000-4000-8000-000000000006';

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
  ),
  2::bigint,
  'a status update broadcasts one signal for the same day'
);

update public.appointments
set
  branch_id = 'd0000000-0000-4000-8000-000000000002',
  starts_at = '2027-01-05 01:00+00',
  ends_at = '2027-01-05 01:30+00'
where id = 'd0000000-0000-4000-8000-000000000006';

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
  ),
  3::bigint,
  'a branch move signals the old branch'
);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000002'
  ),
  1::bigint,
  'a branch move signals the new branch'
);

delete from public.appointments
where id = 'd0000000-0000-4000-8000-000000000006';

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000002'
  ),
  2::bigint,
  'a delete broadcasts a signal for its branch'
);

-- Assigned staff can read their branch topic only.
select set_config(
  'request.jwt.claims',
  '{"sub":"d0000000-0000-4000-8000-000000000005","role":"authenticated"}',
  true
);
set local role authenticated;

select set_config('realtime.topic', 'branch:d0000000-0000-4000-8000-000000000001', true);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
  ),
  3::bigint,
  'assigned staff can read their branch signal topic'
);

select set_config('realtime.topic', 'branch:d0000000-0000-4000-8000-000000000002', true);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000002'
  ),
  0::bigint,
  'assigned staff cannot read another branch signal topic'
);

reset role;

-- The owner can read every branch topic.
select set_config(
  'request.jwt.claims',
  '{"sub":"d0000000-0000-4000-8000-000000000004","role":"authenticated"}',
  true
);
set local role authenticated;

select set_config('realtime.topic', 'branch:d0000000-0000-4000-8000-000000000002', true);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000002'
  ),
  2::bigint,
  'the owner can read any branch signal topic'
);

reset role;

-- Signed-out visitors never read signals.
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select set_config('realtime.topic', 'branch:d0000000-0000-4000-8000-000000000001', true);

select is(
  (
    select count(*)
    from realtime.messages
    where topic = 'branch:d0000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'signed-out visitors cannot read branch signals'
);

reset role;

select is(
  has_function_privilege('authenticated', 'public.broadcast_calendar_change()', 'execute'),
  false,
  'clients cannot call the broadcast trigger function directly'
);

select * from finish();
rollback;
