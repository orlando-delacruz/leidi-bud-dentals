begin;

create extension if not exists pgtap with schema extensions;

select plan(28);

-- Synthetic clinic used only inside this rolled-back transaction.
insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Boundary A', 'Asia/Manila', true, 15, 10),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Boundary B', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Boundary Cleaning', 'Boundary Cleaning', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 30, true),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111', 30, true);

insert into public.branch_hours (branch_id, weekday, open_local, close_local)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1, '09:00', '17:00');

insert into auth.users (id, email)
values
  ('00000000-0000-4000-8000-000000000001', 'owner@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'staff-a@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values
  ('00000000-0000-4000-8000-000000000001', 'owner', false, true),
  ('00000000-0000-4000-8000-000000000002', 'staff', false, true);

insert into public.staff_branches (user_id, branch_id)
values ('00000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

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
    'Boundary Eligible',
    '+639000000801',
    null,
    'staff'
  ),
  (
    'a2222222-2222-4222-8222-222222222222',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-04 02:00+00',
    '2027-01-04 02:40+00',
    'Boundary Cancelled',
    '+639000000802',
    null,
    'staff'
  ),
  (
    'a3333333-3333-4333-8333-333333333333',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-04 03:00+00',
    '2027-01-04 03:40+00',
    'Boundary Moved',
    '+639000000803',
    null,
    'staff'
  ),
  (
    'a4444444-4444-4444-8444-444444444444',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2026-11-01 01:00+00',
    '2026-11-01 01:40+00',
    'Boundary Started',
    '+639000000804',
    null,
    'staff'
  ),
  (
    'a5555555-5555-4555-8555-555555555555',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-04 04:00+00',
    '2027-01-04 04:40+00',
    'Boundary Email Only',
    null,
    'boundary-email@example.test',
    'staff'
  ),
  (
    'a6666666-6666-4666-8666-666666666666',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-04 05:00+00',
    '2027-01-04 05:40+00',
    'Boundary Duplicate',
    '+639000000806',
    null,
    'staff'
  ),
  (
    'a7777777-7777-4777-8777-777777777777',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-05 01:00+00',
    '2027-01-05 01:40+00',
    'Boundary Reopen',
    '+639000000807',
    null,
    'staff'
  ),
  (
    'a8888888-8888-4888-8888-888888888888',
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '11111111-1111-4111-8111-111111111111',
    'confirmed',
    '2027-01-06 01:00+00',
    '2027-01-06 01:40+00',
    'Boundary Other Branch',
    '+639000000808',
    null,
    'staff'
  );

insert into public.closures (id, branch_id, local_date)
values
  ('c1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2027-01-04'),
  ('c2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2026-11-01'),
  ('c3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '2027-01-05'),
  ('c6666666-6666-4666-8666-666666666666', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '2027-01-06');

insert into public.closure_impacts (closure_id, appointment_id)
values
  ('c1111111-1111-4111-8111-111111111111', 'a1111111-1111-4111-8111-111111111111'),
  ('c1111111-1111-4111-8111-111111111111', 'a2222222-2222-4222-8222-222222222222'),
  ('c1111111-1111-4111-8111-111111111111', 'a3333333-3333-4333-8333-333333333333'),
  ('c1111111-1111-4111-8111-111111111111', 'a5555555-5555-4555-8555-555555555555'),
  ('c1111111-1111-4111-8111-111111111111', 'a6666666-6666-4666-8666-666666666666'),
  ('c2222222-2222-4222-8222-222222222222', 'a4444444-4444-4444-8444-444444444444'),
  ('c3333333-3333-4333-8333-333333333333', 'a7777777-7777-4777-8777-777777777777'),
  ('c6666666-6666-4666-8666-666666666666', 'a8888888-8888-4888-8888-888888888888');

insert into public.audit_events (id, branch_id, actor_kind, operation, subject_id)
values
  ('e1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'system', 'closure.notice', 'c1111111-1111-4111-8111-111111111111'),
  ('e2222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'system', 'closure.notice', 'c1111111-1111-4111-8111-111111111111'),
  ('e3333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'system', 'closure.notice', 'c3333333-3333-4333-8333-333333333333');

-- Owner and staff cannot bypass the protected appointment and closure writers.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'a0000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-04 06:00+00',
      '2027-01-04 06:40+00',
      'Owner Direct',
      '+639000000808',
      null,
      'staff'
    )
  $sql$,
  '42501',
  null::text,
  'the owner cannot insert appointments directly'
);

select throws_ok(
  $sql$
    update public.appointments
    set status = 'cancelled'
    where id = 'a1111111-1111-4111-8111-111111111111'
  $sql$,
  '42501',
  null::text,
  'the owner cannot update appointments directly'
);

select throws_ok(
  $sql$
    insert into public.closures (id, branch_id, local_date)
    values (
      'c4444444-4444-4444-8444-444444444444',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2027-01-06'
    )
  $sql$,
  '42501',
  null::text,
  'the owner cannot insert closures directly'
);

select throws_ok(
  $sql$
    delete from public.closures
    where id = 'c1111111-1111-4111-8111-111111111111'
  $sql$,
  '42501',
  null::text,
  'the owner cannot delete closures directly'
);

reset role;

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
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
      '2027-01-04 06:00+00',
      '2027-01-04 06:40+00',
      'Staff Direct',
      '+639000000809',
      null,
      'staff'
    )
  $sql$,
  '42501',
  null::text,
  'branch staff cannot insert appointments directly'
);

select throws_ok(
  $sql$
    update public.appointments
    set status = 'cancelled'
    where id = 'a1111111-1111-4111-8111-111111111111'
  $sql$,
  '42501',
  null::text,
  'branch staff cannot update appointments directly'
);

select throws_ok(
  $sql$
    delete from public.appointments
    where id = 'a1111111-1111-4111-8111-111111111111'
  $sql$,
  '42501',
  null::text,
  'branch staff cannot delete appointments directly'
);

select throws_ok(
  $sql$
    insert into public.closures (id, branch_id, local_date)
    values (
      'c5555555-5555-4555-8555-555555555555',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '2027-01-06'
    )
  $sql$,
  '42501',
  null::text,
  'branch staff cannot insert closures directly'
);

select throws_ok(
  $sql$
    insert into public.closure_impacts (closure_id, appointment_id)
    values (
      'c1111111-1111-4111-8111-111111111111',
      'a7777777-7777-4777-8777-777777777777'
    )
  $sql$,
  '42501',
  null::text,
  'branch staff cannot insert closure impacts directly'
);

select throws_ok(
  $sql$
    update public.closure_impacts
    set messenger_recorded_at = now(),
        messenger_recorded_by = '00000000-0000-4000-8000-000000000002'
    where closure_id = 'c1111111-1111-4111-8111-111111111111'
      and appointment_id = 'a1111111-1111-4111-8111-111111111111'
  $sql$,
  '42501',
  null::text,
  'branch staff cannot update closure impacts directly'
);

reset role;

-- Contact validation and normalization apply to every appointment write.
select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-06 01:00+00',
      '2027-01-06 01:40+00',
      'Bad Phone',
      'not-a-phone',
      null,
      'staff'
    )
  $sql$,
  '23514',
  null::text,
  'an invalid phone number is rejected at the table boundary'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000002',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-06 02:00+00',
      '2027-01-06 02:40+00',
      'Bad Email',
      null,
      'not-an-email',
      'staff'
    )
  $sql$,
  '23514',
  null::text,
  'an invalid email address is rejected at the table boundary'
);

select throws_ok(
  $sql$
    insert into public.appointments (
      id, branch_id, service_id, status, starts_at, ends_at,
      patient_name, patient_phone, patient_email, source
    )
    values (
      'aa000000-0000-4000-8000-000000000003',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      'confirmed',
      '2027-01-06 03:00+00',
      '2027-01-06 03:40+00',
      'No Contact',
      '   ',
      null,
      'staff'
    )
  $sql$,
  '23514',
  null::text,
  'a blank contact is rejected at the table boundary'
);

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values (
  'aa000000-0000-4000-8000-000000000004',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'confirmed',
  '2027-01-06 04:00+00',
  '2027-01-06 04:40+00',
  'Formatted Phone',
  '+63 (900) 000-0004',
  null,
  'staff'
);

select is(
  (
    select patient_phone
    from public.appointments
    where id = 'aa000000-0000-4000-8000-000000000004'
  ),
  '+639000000004',
  'the accepted phone separators are normalized before storage'
);

-- The approved functions still work after direct grants are removed.
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
set local role authenticated;

select lives_ok(
  $sql$
    select public.create_staff_appointment(
      'ab000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '11111111-1111-4111-8111-111111111111',
      '2027-01-11 01:00+00',
      'RPC Created',
      '+639000000810',
      null
    )
  $sql$,
  'branch staff can still create an appointment through the protected function'
);

select lives_ok(
  $sql$
    select public.cancel_appointment(
      'ab000000-0000-4000-8000-000000000002',
      (
        select id from public.appointments
        where patient_name = 'RPC Created'
        limit 1
      )
    )
  $sql$,
  'branch staff can still cancel through the protected function'
);

select is(
  public.record_closure_messenger(
    'ab000000-0000-4000-8000-000000000003',
    'c1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111'
  ),
  'a1111111-1111-4111-8111-111111111111'::uuid,
  'branch staff can record Messenger follow-up through the protected function'
);

select throws_ok(
  $sql$
    select public.record_closure_messenger(
      'ab000000-0000-4000-8000-000000000004',
      'c6666666-6666-4666-8666-666666666666',
      'a8888888-8888-4888-8888-888888888888'
    )
  $sql$,
  '42501',
  null::text,
  'Messenger follow-up still checks branch access'
);

reset role;

-- One notice per closure, visit and channel, even with different events.
insert into public.notifications (
  id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
  status, recipient_ref, destination, template_locale, attempt_count
)
values (
  'ac000000-0000-4000-8000-000000000001',
  'e1111111-1111-4111-8111-111111111111',
  'c1111111-1111-4111-8111-111111111111',
  'a6666666-6666-4666-8666-666666666666',
  'patient',
  'sms',
  'queued',
  'duplicate-1',
  '+639000000806',
  'en',
  0
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
      status, recipient_ref, destination, template_locale, attempt_count
    )
    values (
      'ac000000-0000-4000-8000-000000000002',
      'e2222222-2222-4222-8222-222222222222',
      'c1111111-1111-4111-8111-111111111111',
      'a6666666-6666-4666-8666-666666666666',
      'patient',
      'sms',
      'queued',
      'duplicate-2',
      '+639000000806',
      'en',
      0
    )
  $sql$,
  '23505',
  null::text,
  'a closure notice is unique per visit and channel'
);

-- Queueing rechecks the visit at send time.
select results_eq(
  $sql$
    select appointment_id
    from public.queue_closure_notices(
      'ad000000-0000-4000-8000-000000000001',
      'c1111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      array[
        'a1111111-1111-4111-8111-111111111111',
        'a5555555-5555-4555-8555-555555555555'
      ]::uuid[],
      'sms',
      'en'
    )
    order by appointment_id
  $sql$,
  $sql$
    values
      ('a1111111-1111-4111-8111-111111111111'::uuid),
      ('a5555555-5555-4555-8555-555555555555'::uuid)
  $sql$,
  'queueing returns only the selected visits that are still eligible'
);

select is(
  (
    select status
    from public.notifications
    where impact_closure_id = 'c1111111-1111-4111-8111-111111111111'
      and impact_appointment_id = 'a5555555-5555-4555-8555-555555555555'
      and channel = 'sms'
  ),
  'skipped',
  'a missing contact stays visible as skipped'
);

update public.appointments
set status = 'cancelled'
where id = 'a2222222-2222-4222-8222-222222222222';

update public.appointments
set branch_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    starts_at = '2027-01-04 03:00+00',
    ends_at = '2027-01-04 03:40+00'
where id = 'a3333333-3333-4333-8333-333333333333';

select is_empty(
  $sql$
    select appointment_id
    from public.queue_closure_notices(
      'ad000000-0000-4000-8000-000000000002',
      'c1111111-1111-4111-8111-111111111111',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      array[
        'a2222222-2222-4222-8222-222222222222',
        'a3333333-3333-4333-8333-333333333333'
      ]::uuid[],
      'sms',
      'en'
    )
  $sql$,
  'cancelled and moved visits are not queued'
);

select is_empty(
  $sql$
    select appointment_id
    from public.queue_closure_notices(
      'ad000000-0000-4000-8000-000000000003',
      'c2222222-2222-4222-8222-222222222222',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      array['a4444444-4444-4444-8444-444444444444']::uuid[],
      'sms',
      'en'
    )
  $sql$,
  'a visit that has already started is not queued'
);

-- Reopening stops a queued notice before it is sent.
insert into public.notifications (
  id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
  status, recipient_ref, destination, template_locale, attempt_count
)
values (
  'ac000000-0000-4000-8000-000000000003',
  'e3333333-3333-4333-8333-333333333333',
  'c3333333-3333-4333-8333-333333333333',
  'a7777777-7777-4777-8777-777777777777',
  'patient',
  'sms',
  'queued',
  'reopen-notice',
  '+639000000807',
  'en',
  0
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
set local role authenticated;

select lives_ok(
  $sql$
    select public.reopen_closure(
      'ae000000-0000-4000-8000-000000000001',
      'c3333333-3333-4333-8333-333333333333'
    )
  $sql$,
  'the owner can still reopen a date through the protected function'
);

reset role;

select is(
  (
    select status
    from public.notifications
    where id = 'ac000000-0000-4000-8000-000000000003'
  ),
  'skipped',
  'reopening stops a queued closure notice'
);

select is_empty(
  $sql$
    select appointment_id
    from public.queue_closure_notices(
      'ae000000-0000-4000-8000-000000000002',
      'c3333333-3333-4333-8333-333333333333',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      array['a7777777-7777-4777-8777-777777777777']::uuid[],
      'sms',
      'en'
    )
  $sql$,
  'a reopened closure cannot queue another notice'
);

select is(
  (
    select count(*)
    from public.audit_events
    where operation = 'closure.messenger_recorded'
      and subject_id = 'a1111111-1111-4111-8111-111111111111'
  ),
  1::bigint,
  'Messenger follow-up records an audit event'
);

select is(
  (
    select count(*)
    from public.audit_events
    where operation = 'closure.notices_queued'
      and subject_id = 'c1111111-1111-4111-8111-111111111111'
  ),
  1::bigint,
  'queueing closure notices records an audit event'
);

select * from finish();
rollback;
