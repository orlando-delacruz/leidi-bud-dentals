begin;

create extension if not exists pgtap with schema extensions;

select plan(29);

-- Two active branches and one inactive branch; one bookable service.
insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Branch B', 'Asia/Manila', true, 15, 10),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Branch C', 'Asia/Manila', false, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values
  ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true),
  ('22222222-2222-4222-8222-222222222222', 'Checkup', 'Pagsusuri', 20, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 30, true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 45, true);

insert into public.branch_hours (branch_id, weekday, open_local, close_local)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, '09:00', '17:00'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2, '09:00', '17:00');

-- The first active hold at Branch A blocks 09:00-09:40 local (01:00-01:40 UTC).
insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values (
  'a1111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'confirmed',
  '2027-01-04 01:00+00',
  '2027-01-04 01:40+00',
  'Existing Hold',
  '+639000000001',
  null,
  'staff'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a2222222-2222-4222-8222-222222222222',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 02:00+00',
      '2027-01-04 01:59+00',
      'Backwards',
      '+639000000002',
      null,
      'staff'
    )
  $sql$,
  '23514',
  null::text,
  'appointments must end after they start'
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
      'pending',
      '2027-01-04 02:00+00',
      '2027-01-04 02:30+00',
      'No Contact',
      null,
      null,
      'guest'
    )
  $sql$,
  '23514',
  null::text,
  'appointments need a phone number or email address'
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
      'confirmed',
      '2027-01-04 01:20+00',
      '2027-01-04 02:00+00',
      'Confirmed Overlap',
      '+639000000003',
      null,
      'staff'
    )
  $sql$,
  '23P01',
  null::text,
  'confirmed appointments cannot overlap at one branch'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a5555555-5555-4555-8555-555555555555',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'pending',
      '2027-01-04 01:20+00',
      '2027-01-04 02:00+00',
      'Pending Overlap',
      '+639000000004',
      null,
      'guest'
    )
  $sql$,
  '23P01',
  null::text,
  'pending requests cannot overlap a held time'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a6666666-6666-4666-8666-666666666666',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 01:40+00',
      '2027-01-04 02:10+00',
      'Adjacent',
      '+639000000005',
      null,
      'staff'
    )
  $sql$,
  'an appointment may start when the previous hold ends'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a7777777-7777-4777-8777-777777777777',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 03:00+00',
      '2027-01-04 03:30+00',
      'Separate Hold',
      '+639000000006',
      null,
      'staff'
    )
  $sql$,
  'separate appointments can share a branch day'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a8888888-8888-4888-8888-888888888888',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'cancelled',
      '2027-01-04 04:00+00',
      '2027-01-04 04:30+00',
      'Cancelled Hold',
      '+639000000007',
      null,
      'guest'
    )
  $sql$,
  'a cancelled appointment can be recorded'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a9999999-9999-4999-8999-999999999999',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 04:00+00',
      '2027-01-04 04:30+00',
      'Reused After Cancellation',
      '+639000000008',
      null,
      'staff'
    )
  $sql$,
  'a cancelled appointment releases its time'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000010',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'declined',
      '2027-01-04 05:00+00',
      '2027-01-04 05:30+00',
      'Declined Hold',
      '+639000000009',
      null,
      'guest'
    )
  $sql$,
  'a declined appointment can be recorded'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000011',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 05:00+00',
      '2027-01-04 05:30+00',
      'Reused After Decline',
      '+639000000010',
      null,
      'staff'
    )
  $sql$,
  'a declined appointment releases its time'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000012',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'expired',
      '2027-01-04 06:00+00',
      '2027-01-04 06:30+00',
      'Expired Hold',
      '+639000000011',
      null,
      'guest'
    )
  $sql$,
  'an expired appointment can be recorded'
);

select lives_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000013',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 06:00+00',
      '2027-01-04 06:30+00',
      'Reused After Expiry',
      '+639000000012',
      null,
      'staff'
    )
  $sql$,
  'an expired appointment releases its time'
);

select lives_ok(
  $sql$
    insert into public.closures (id, branch_id, local_date)
    values (
      'c1111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2027-01-04'
    )
  $sql$,
  'a branch can close a local date'
);

select throws_ok(
  $sql$
    insert into public.closures (id, branch_id, local_date)
    values (
      'c2222222-2222-4222-8222-222222222222',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2027-01-04'
    )
  $sql$,
  '23505',
  null::text,
  'one closure exists per branch and local date'
);

select lives_ok(
  $sql$
    insert into public.closures (id, branch_id, local_date)
    values (
      'c3333333-3333-4333-8333-333333333333',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '2027-01-04'
    )
  $sql$,
  'different branches can close the same local date'
);

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values (
  'a1212121-1212-4121-8121-121212121212',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'confirmed',
  '2027-01-05 01:00+00',
  '2027-01-05 01:30+00',
  'Next Local Day',
  '+639000000013',
  null,
  'staff'
);

select lives_ok(
  $sql$
    insert into public.closure_impacts (closure_id, appointment_id)
    values (
      'c1111111-1111-4111-8111-111111111111',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  'an impact links a closure to an appointment on the same branch and local day'
);

select throws_ok(
  $sql$
    insert into public.closure_impacts (closure_id, appointment_id)
    values (
      'c1111111-1111-4111-8111-111111111111',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  '23505',
  null::text,
  'one impact exists per closure and appointment'
);

select throws_ok(
  $sql$
    update public.closure_impacts
    set messenger_recorded_at = now()
    where closure_id = 'c1111111-1111-4111-8111-111111111111'
      and appointment_id = 'a1111111-1111-4111-8111-111111111111'
  $sql$,
  '23514',
  null::text,
  'Messenger follow-up time and recorder are paired'
);

select throws_ok(
  $sql$
    insert into public.closure_impacts (closure_id, appointment_id)
    values (
      'c3333333-3333-4333-8333-333333333333',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  '23514',
  null::text,
  'closure impacts cannot cross branches'
);

select throws_ok(
  $sql$
    insert into public.closure_impacts (closure_id, appointment_id)
    values (
      'c1111111-1111-4111-8111-111111111111',
      'a1212121-1212-4121-8121-121212121212'
    )
  $sql$,
  '23514',
  null::text,
  'closure impacts must fall on the closure local date'
);

select throws_ok(
  $sql$
    insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      3,
      '08:00',
      '07:00'
    )
  $sql$,
  '23514',
  null::text,
  'branch hours must close after they open on the same local day'
);

select throws_ok(
  $sql$
    insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      0,
      '09:00',
      '17:00'
    )
  $sql$,
  '23514',
  null::text,
  'branch hours use weekdays 1 through 7'
);

select throws_ok(
  $sql$
    insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      1,
      '16:00',
      '18:00'
    )
  $sql$,
  null::character,
  null::text,
  'branch hours cannot overlap within one branch'
);

select lives_ok(
  $sql$
    insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      1,
      '17:00',
      '18:00'
    )
  $sql$,
  'adjacent branch hours are allowed'
);

select throws_ok(
  $sql$
    insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      1,
      '10:00',
      '11:00'
    )
  $sql$,
  null::character,
  null::text,
  'active branches cannot be open at the same time'
);

select lives_ok(
  $sql$
    insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values (
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      1,
      '10:00',
      '11:00'
    )
  $sql$,
  'inactive branches do not block another branch schedule'
);

select throws_ok(
  $sql$
    update public.branches
    set active = true
    where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  $sql$,
  null::character,
  null::text,
  'an inactive branch cannot activate into an overlapping schedule'
);

select throws_ok(
  $sql$
    insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '22222222-2222-4222-8222-222222222222',
      0,
      true
    )
  $sql$,
  '23514',
  null::text,
  'a branch service duration must be positive'
);

select throws_ok(
  $sql$
    insert into public.branches (
      id, name, time_zone, active, start_spacing_minutes, cleanup_minutes
    )
    values (
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      'Bad Zone',
      'Not/AZone',
      true,
      15,
      10
    )
  $sql$,
  '23514',
  null::text,
  'a branch needs a valid IANA time zone'
);

select * from finish();
rollback;
