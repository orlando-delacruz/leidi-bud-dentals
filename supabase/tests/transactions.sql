begin;

create extension if not exists pgtap with schema extensions;

select plan(34);

create temporary table tx_ids (
  name text primary key,
  id uuid not null
);

insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Branch B', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 30, true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 30, true);

insert into public.branch_hours (branch_id, weekday, open_local, close_local)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, '09:00', '17:00'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2, '09:00', '17:00');

insert into auth.users (id, email)
values
  ('00000000-0000-4000-8000-000000000001', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'staff-a@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'staff-b@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values
  ('00000000-0000-4000-8000-000000000001', 'owner', false, true),
  ('00000000-0000-4000-8000-000000000002', 'staff', false, true),
  ('00000000-0000-4000-8000-000000000003', 'staff', false, true);

insert into public.staff_branches (user_id, branch_id)
values
  ('00000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('00000000-0000-4000-8000-000000000003', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

-- Availability respects hours, spacing, and service cleanup.
select is(
  (select min(starts_at) from public.get_available_slots(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04'
  )),
  '2027-01-04 01:00+00'::timestamptz,
  'the first public slot starts at branch opening'
);

select is(
  (select starts_at from public.get_available_slots(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04'
  ) order by starts_at offset 1 limit 1),
  '2027-01-04 01:15+00'::timestamptz,
  'slots follow the configured start spacing'
);

-- A guest request holds the time, records a receipt, and replays safely.
insert into tx_ids (name, id)
values (
  'guest1',
  public.request_guest_appointment(
    '10000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04 01:00+00',
    'Guest One',
    '+639000000001',
    null
  )
);

select results_eq(
  $sql$
    select status, source from public.appointments
    where id = (select id from tx_ids where name = 'guest1')
  $sql$,
  $sql$ values ('pending'::text, 'guest'::text) $sql$,
  'a guest request starts pending from a guest'
);

select is(
  public.request_guest_appointment(
    '10000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04 01:00+00',
    'Guest One',
    '+639000000001',
    null
  ),
  (select id from tx_ids where name = 'guest1'),
  'a repeated request returns the original appointment'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      '10000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 01:15+00',
      'Guest One',
      '+639000000001',
      null
    )
  $sql$,
  '23505',
  null::text,
  'a request key cannot be reused with different input'
);

select is(
  (select count(*) from public.get_available_slots(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04'
  ) where starts_at = '2027-01-04 01:00+00'::timestamptz),
  0::bigint,
  'a held time is removed from availability'
);

select is(
  (select count(*) from public.get_available_slots(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04'
  ) where starts_at = '2027-01-04 01:45+00'::timestamptz),
  1::bigint,
  'a time after the hold remains available'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      '10000000-0000-4000-8000-000000000002',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 01:00+00',
      'Guest Two',
      '+639000000002',
      null
    )
  $sql$,
  '23514',
  null::text,
  'a taken time cannot be requested again'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      '10000000-0000-4000-8000-000000000003',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 12:00+00',
      'Guest Three',
      '+639000000003',
      null
    )
  $sql$,
  '23514',
  null::text,
  'a time outside branch hours is rejected'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      '10000000-0000-4000-8000-000000000004',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 01:45+00',
      'Guest Four',
      null,
      null
    )
  $sql$,
  '23514',
  null::text,
  'a request needs a phone number or email address'
);

-- Staff bookings require branch access and start confirmed.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

insert into tx_ids (name, id)
values (
  'staff1',
  public.create_staff_appointment(
    '20000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04 02:00+00',
    'Staff One',
    '+639000000010',
    null
  )
);

select results_eq(
  $sql$
    select status, source from public.appointments
    where id = (select id from tx_ids where name = 'staff1')
  $sql$,
  $sql$ values ('confirmed'::text, 'staff'::text) $sql$,
  'a staff booking starts confirmed'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select throws_ok(
  $sql$
    select public.create_staff_appointment(
      '20000000-0000-4000-8000-000000000002',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 02:30+00',
      'Wrong Branch',
      '+639000000011',
      null
    )
  $sql$,
  '42501',
  null::text,
  'staff cannot book outside assigned branches'
);

-- Confirmation, decline, release, and cancellation.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select public.confirm_appointment(
  '30000000-0000-4000-8000-000000000001',
  (select id from tx_ids where name = 'guest1')
);

select is(
  (select status from public.appointments where id = (select id from tx_ids where name = 'guest1')),
  'confirmed',
  'staff can confirm a pending request'
);

insert into tx_ids (name, id)
values (
  'guest2',
  public.request_guest_appointment(
    '10000000-0000-4000-8000-000000000005',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04 03:00+00',
    'Guest Two',
    '+639000000005',
    null
  )
);

select public.decline_appointment(
  '30000000-0000-4000-8000-000000000002',
  (select id from tx_ids where name = 'guest2')
);

select is(
  (select status from public.appointments where id = (select id from tx_ids where name = 'guest2')),
  'declined',
  'staff can decline a pending request'
);

select is(
  (select count(*) from public.get_available_slots(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04'
  ) where starts_at = '2027-01-04 03:00+00'::timestamptz),
  1::bigint,
  'a declined request releases its time'
);

select public.cancel_appointment(
  '30000000-0000-4000-8000-000000000003',
  (select id from tx_ids where name = 'staff1')
);

select is(
  (select status from public.appointments where id = (select id from tx_ids where name = 'staff1')),
  'cancelled',
  'staff can cancel a future confirmed visit'
);

-- Rescheduling moves the hold and preserves it on failure.
select public.reschedule_appointment(
  '40000000-0000-4000-8000-000000000001',
  (select id from tx_ids where name = 'guest1'),
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  '2027-01-04 06:00+00'
);

select is(
  (select starts_at from public.appointments where id = (select id from tx_ids where name = 'guest1')),
  '2027-01-04 06:00+00'::timestamptz,
  'staff can move a visit to another available time'
);

insert into tx_ids (name, id)
values (
  'staff2',
  public.create_staff_appointment(
    '20000000-0000-4000-8000-000000000003',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04 04:00+00',
    'Staff Two',
    '+639000000012',
    null
  )
);

select throws_ok(
  $sql$
    select public.reschedule_appointment(
      '40000000-0000-4000-8000-000000000002',
      (select id from tx_ids where name = 'guest1'),
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 04:00+00'
    )
  $sql$,
  '23514',
  null::text,
  'a conflicting reschedule is rejected'
);

select is(
  (select starts_at from public.appointments where id = (select id from tx_ids where name = 'guest1')),
  '2027-01-04 06:00+00'::timestamptz,
  'a failed reschedule keeps the original time'
);

select throws_ok(
  $sql$
    select public.reschedule_appointment(
      '40000000-0000-4000-8000-000000000003',
      (select id from tx_ids where name = 'guest1'),
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-05 01:00+00'
    )
  $sql$,
  '42501',
  null::text,
  'only the owner may move a visit across branches'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select public.reschedule_appointment(
  '40000000-0000-4000-8000-000000000004',
  (select id from tx_ids where name = 'guest1'),
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '11111111-1111-4111-8111-111111111111',
  '2027-01-05 01:00+00'
);

select results_eq(
  $sql$
    select branch_id, starts_at from public.appointments
    where id = (select id from tx_ids where name = 'guest1')
  $sql$,
  $sql$
    values (
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid,
      '2027-01-05 01:00+00'::timestamptz
    )
  $sql$,
  'the owner can move a visit across branches'
);

-- Closures flag affected future visits and block new bookings.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

insert into tx_ids (name, id)
values (
  'staff3',
  public.create_staff_appointment(
    '20000000-0000-4000-8000-000000000004',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    '2027-01-04 05:00+00',
    'Staff Three',
    '+639000000013',
    null
  )
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);

select throws_ok(
  $sql$
    select public.save_closure(
      '50000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2027-01-04'
    )
  $sql$,
  '42501',
  null::text,
  'staff cannot close another branch'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

insert into tx_ids (name, id)
values (
  'closure',
  public.save_closure(
    '50000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '2027-01-04'
  )
);

select is(
  (select count(*) from public.closure_impacts
   where closure_id = (select id from tx_ids where name = 'closure')),
  2::bigint,
  'a closure flags affected future visits'
);

select throws_ok(
  $sql$
    select public.request_guest_appointment(
      '10000000-0000-4000-8000-000000000006',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-04 07:00+00',
      'Closed Day',
      '+639000000006',
      null
    )
  $sql$,
  '23514',
  null::text,
  'a closed date cannot accept a new booking'
);

select throws_ok(
  $sql$
    select public.reopen_closure(
      '60000000-0000-4000-8000-000000000001',
      (select id from tx_ids where name = 'closure')
    )
  $sql$,
  '42501',
  null::text,
  'staff cannot reopen a closure'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select public.reopen_closure(
  '60000000-0000-4000-8000-000000000002',
  (select id from tx_ids where name = 'closure')
);

select is(
  (select count(*) from public.closures
   where id = (select id from tx_ids where name = 'closure')),
  0::bigint,
  'the owner can reopen a date'
);

-- Timing edits are owner-only and cannot invalidate saved visits.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);

select throws_ok(
  $sql$
    select public.save_branch_timing(
      '70000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      15,
      10,
      '[{"weekday":1,"open_local":"08:00","close_local":"18:00"}]'::jsonb
    )
  $sql$,
  '42501',
  null::text,
  'staff cannot change clinic timing'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select throws_ok(
  $sql$
    select public.save_branch_timing(
      '70000000-0000-4000-8000-000000000002',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      15,
      10,
      '[{"weekday":1,"open_local":"14:00","close_local":"17:00"}]'::jsonb
    )
  $sql$,
  'LB001',
  null::text,
  'timing changes that conflict with saved visits are rejected'
);

select public.save_branch_timing(
  '70000000-0000-4000-8000-000000000003',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  15,
  10,
  '[{"weekday":1,"open_local":"08:00","close_local":"18:00"}]'::jsonb
);

select is(
  (select open_local from public.branch_hours
   where branch_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
     and weekday = 1),
  '08:00'::time,
  'a compatible timing change is saved'
);

-- Expiry releases a pending hold that has started.
insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values (
  'a9999999-9999-4999-8999-999999999999',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'pending',
  now() - interval '1 day',
  now() - interval '1 day' + interval '40 minutes',
  'Expired Guest',
  '+639000000099',
  null,
  'guest'
);

select public.expire_pending_appointments();

select is(
  (select status from public.appointments
   where id = 'a9999999-9999-4999-8999-999999999999'),
  'expired',
  'a pending hold expires when its start passes'
);

select is(
  has_function_privilege(
    'anon',
    'public.get_available_slots(uuid,uuid,date,boolean,uuid)',
    'EXECUTE'
  ),
  true,
  'public guests can read availability'
);

select is(
  has_function_privilege(
    'anon',
    'public.begin_operation(text,uuid,text,uuid)',
    'EXECUTE'
  ),
  false,
  'public guests cannot use internal receipt helpers'
);

select is(
  has_function_privilege(
    'anon',
    'public.create_staff_appointment(uuid,uuid,uuid,timestamptz,text,text,text)',
    'EXECUTE'
  ),
  false,
  'public guests cannot call staff booking'
);

select is(
  has_function_privilege(
    'authenticated',
    'public.create_staff_appointment(uuid,uuid,uuid,timestamptz,text,text,text)',
    'EXECUTE'
  ),
  true,
  'authenticated staff can call staff booking'
);

select * from finish();
rollback;
