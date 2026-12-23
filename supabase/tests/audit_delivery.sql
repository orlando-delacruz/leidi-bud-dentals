begin;

create extension if not exists pgtap with schema extensions;

select plan(30);

insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  30,
  true
);

insert into auth.users (id, email)
values ('00000000-0000-4000-8000-000000000001', 'owner@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values ('00000000-0000-4000-8000-000000000001', 'owner', false, true);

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
  'Fake Patient',
  '+639000000001',
  null,
  'guest'
);

insert into public.closures (id, branch_id, local_date)
values (
  'c1111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '2027-01-04'
);

insert into public.closure_impacts (closure_id, appointment_id)
values (
  'c1111111-1111-4111-8111-111111111111',
  'a1111111-1111-4111-8111-111111111111'
);

insert into public.audit_events (
  id, branch_id, actor_user_id, actor_kind, operation, subject_id, occurred_at
)
values (
  'e1111111-1111-4111-8111-111111111111',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '00000000-0000-4000-8000-000000000001',
  'staff',
  'closure.created',
  'c1111111-1111-4111-8111-111111111111',
  now()
);

-- Operation receipts make repeated requests return their original result.
select lives_ok(
  $sql$
    insert into public.operation_receipts (scope, key, payload_digest, result_ref)
    values (
      'booking:guest',
      'f1111111-1111-4111-8111-111111111111',
      'digest-one',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  'a completed operation can be recorded'
);

select throws_ok(
  $sql$
    insert into public.operation_receipts (scope, key, payload_digest, result_ref)
    values (
      'booking:guest',
      'f1111111-1111-4111-8111-111111111111',
      'digest-one',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  '23505',
  null::text,
  'one receipt exists per scope and key'
);

select lives_ok(
  $sql$
    insert into public.operation_receipts (scope, key, payload_digest, result_ref)
    values (
      'booking:staff',
      'f1111111-1111-4111-8111-111111111111',
      'digest-one',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  'the same request key may be reused in another scope'
);

select throws_ok(
  $sql$
    insert into public.operation_receipts (scope, key, payload_digest, result_ref)
    values (
      '   ',
      'f2222222-2222-4222-8222-222222222222',
      'digest-one',
      'a1111111-1111-4111-8111-111111111111'
    )
  $sql$,
  '23514',
  null::text,
  'operation receipts need a nonblank scope'
);

-- Audit events identify the actor kind consistently.
select lives_ok(
  $sql$
    insert into public.audit_events (
      id, branch_id, actor_user_id, actor_kind, operation, subject_id, occurred_at
    )
    values (
      'e2222222-2222-4222-8222-222222222222',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '00000000-0000-4000-8000-000000000001',
      'staff',
      'appointment.confirmed',
      'a1111111-1111-4111-8111-111111111111',
      now()
    )
  $sql$,
  'a staff audit event names the staff member'
);

select lives_ok(
  $sql$
    insert into public.audit_events (
      id, branch_id, actor_user_id, actor_kind, operation, subject_id, occurred_at
    )
    values (
      'e3333333-3333-4333-8333-333333333333',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      'guest',
      'appointment.requested',
      'a1111111-1111-4111-8111-111111111111',
      now()
    )
  $sql$,
  'a guest audit event has no staff actor'
);

select throws_ok(
  $sql$
    insert into public.audit_events (
      id, branch_id, actor_user_id, actor_kind, operation, subject_id, occurred_at
    )
    values (
      'e4444444-4444-4444-8444-444444444444',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      'staff',
      'appointment.confirmed',
      'a1111111-1111-4111-8111-111111111111',
      now()
    )
  $sql$,
  '23514',
  null::text,
  'a staff audit event requires a staff actor'
);

select throws_ok(
  $sql$
    insert into public.audit_events (
      id, branch_id, actor_user_id, actor_kind, operation, subject_id, occurred_at
    )
    values (
      'e5555555-5555-4555-8555-555555555555',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '00000000-0000-4000-8000-000000000001',
      'guest',
      'appointment.requested',
      'a1111111-1111-4111-8111-111111111111',
      now()
    )
  $sql$,
  '23514',
  null::text,
  'a guest audit event cannot name a staff actor'
);

select throws_ok(
  $sql$
    insert into public.audit_events (
      id, branch_id, actor_user_id, actor_kind, operation, subject_id, occurred_at
    )
    values (
      'e6666666-6666-4666-8666-666666666666',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      null,
      'system',
      '   ',
      'a1111111-1111-4111-8111-111111111111',
      now()
    )
  $sql$,
  '23514',
  null::text,
  'audit events need an operation code'
);

-- Patient notices must carry a valid closure impact and delivery state.
select lives_ok(
  $sql$
    insert into public.notifications (
      id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
      status, recipient_ref, destination, template_locale, attempt_count
    )
    values (
      'f1111111-1111-4111-8111-111111111111',
      'e1111111-1111-4111-8111-111111111111',
      'c1111111-1111-4111-8111-111111111111',
      'a1111111-1111-4111-8111-111111111111',
      'patient',
      'sms',
      'queued',
      'patient-1',
      '+639000000010',
      'en',
      0
    )
  $sql$,
  'a patient closure notice is recorded'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
      status, recipient_ref, destination, template_locale, attempt_count
    )
    values (
      'f2222222-2222-4222-8222-222222222222',
      'e1111111-1111-4111-8111-111111111111',
      'c1111111-1111-4111-8111-111111111111',
      'a1111111-1111-4111-8111-111111111111',
      'patient',
      'sms',
      'queued',
      'patient-1',
      '+639000000010',
      'en',
      0
    )
  $sql$,
  '23505',
  null::text,
  'one notice exists per event, recipient, and channel'
);

select lives_ok(
  $sql$
    insert into public.notifications (
      id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
      status, recipient_ref, destination, template_locale, attempt_count
    )
    values (
      'f3333333-3333-4333-8333-333333333333',
      'e1111111-1111-4111-8111-111111111111',
      'c1111111-1111-4111-8111-111111111111',
      'a1111111-1111-4111-8111-111111111111',
      'patient',
      'email',
      'queued',
      'patient-1',
      'fake@example.test',
      'en',
      0
    )
  $sql$,
  'the other channel is a separate notice'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count
    )
    values (
      'f4444444-4444-4444-8444-444444444444',
      'e1111111-1111-4111-8111-111111111111',
      'owner',
      'email',
      'queued',
      'owner-1',
      'owner@example.test',
      'en',
      0
    )
  $sql$,
  '23514',
  null::text,
  'owner notices use SMS only'
);

select lives_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count
    )
    values (
      'f5555555-5555-4555-8555-555555555555',
      'e1111111-1111-4111-8111-111111111111',
      'owner',
      'sms',
      'queued',
      'owner-1',
      '+639000000011',
      'en',
      0
    )
  $sql$,
  'an owner alert is recorded without patient impact'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count, lease_expires_at
    )
    values (
      'f6666666-6666-4666-8666-666666666666',
      'e1111111-1111-4111-8111-111111111111',
      'patient',
      'sms',
      'sending',
      'patient-2',
      '+639000000012',
      'en',
      1,
      null
    )
  $sql$,
  '23514',
  null::text,
  'a sending notice needs a lease'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count, lease_expires_at
    )
    values (
      'f7777777-7777-4777-8777-777777777777',
      'e1111111-1111-4111-8111-111111111111',
      'patient',
      'sms',
      'sending',
      'patient-3',
      null,
      'en',
      1,
      now() + interval '5 minutes'
    )
  $sql$,
  '23514',
  null::text,
  'a sending notice needs a destination'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
      status, recipient_ref, destination, template_locale, attempt_count
    )
    values (
      'f8888888-8888-4888-8888-888888888888',
      'e1111111-1111-4111-8111-111111111111',
      'c1111111-1111-4111-8111-111111111111',
      null,
      'patient',
      'sms',
      'queued',
      'patient-4',
      '+639000000013',
      'en',
      0
    )
  $sql$,
  '23514',
  null::text,
  'a notice impact needs both closure and appointment'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count, provider_ref
    )
    values (
      'f9999999-9999-4999-8999-999999999999',
      'e1111111-1111-4111-8111-111111111111',
      'patient',
      'sms',
      'accepted',
      'patient-5',
      '+639000000014',
      'en',
      1,
      null
    )
  $sql$,
  '23514',
  null::text,
  'an accepted notice needs a provider reference'
);

-- Setup rows for claim and terminal-state checks.
insert into public.notifications (
  id, event_id, audience, channel, status, recipient_ref, destination,
  template_locale, attempt_count
)
values
  (
    'fa000000-0000-4000-8000-000000000001',
    'e1111111-1111-4111-8111-111111111111',
    'patient',
    'sms',
    'queued',
    'patient-6',
    '+639000000015',
    'en',
    0
  ),
  (
    'fa000000-0000-4000-8000-000000000002',
    'e1111111-1111-4111-8111-111111111111',
    'patient',
    'sms',
    'queued',
    'patient-7',
    '+639000000016',
    'en',
    0
  );

insert into public.notifications (
  id, event_id, audience, channel, status, recipient_ref, destination,
  template_locale, attempt_count, provider_ref
)
values (
  'fb000000-0000-4000-8000-000000000001',
  'e1111111-1111-4111-8111-111111111111',
  'patient',
  'sms',
  'accepted',
  'patient-8',
  '+639000000017',
  'en',
  1,
  'provider-accepted'
);

insert into public.notifications (
  id, event_id, audience, channel, status, recipient_ref, destination,
  template_locale, attempt_count, lease_expires_at
)
values (
  'fb000000-0000-4000-8000-000000000002',
  'e1111111-1111-4111-8111-111111111111',
  'patient',
  'sms',
  'sending',
  'patient-9',
  '+639000000018',
  'en',
  1,
  now() - interval '5 minutes'
);

insert into public.notifications (
  id, event_id, audience, channel, status, recipient_ref, destination,
  template_locale, attempt_count, provider_ref
)
values (
  'fc000000-0000-4000-8000-000000000001',
  'e1111111-1111-4111-8111-111111111111',
  'patient',
  'sms',
  'accepted',
  'patient-10',
  '+639000000019',
  'en',
  1,
  'provider-duplicate'
);

select lives_ok(
  $sql$
    update public.notifications
    set status = 'sending',
        attempt_count = attempt_count + 1,
        lease_expires_at = now() + interval '5 minutes'
    where id = 'fa000000-0000-4000-8000-000000000001'
  $sql$,
  'claiming a send increments attempts once'
);

select throws_ok(
  $sql$
    update public.notifications
    set status = 'sending',
        attempt_count = attempt_count + 2,
        lease_expires_at = now() + interval '5 minutes'
    where id = 'fa000000-0000-4000-8000-000000000002'
  $sql$,
  '23514',
  null::text,
  'a claim cannot skip an attempt count'
);

select throws_ok(
  $sql$
    update public.notifications
    set status = 'queued'
    where id = 'fb000000-0000-4000-8000-000000000001'
  $sql$,
  '23514',
  null::text,
  'an accepted notice cannot return to the queue'
);

select throws_ok(
  $sql$
    update public.notifications
    set status = 'queued'
    where id = 'fa000000-0000-4000-8000-000000000001'
  $sql$,
  '23514',
  null::text,
  'an active send claim cannot return to the queue'
);

select throws_ok(
  $sql$
    update public.notifications
    set status = 'queued'
    where id = 'fb000000-0000-4000-8000-000000000002'
  $sql$,
  '23514',
  null::text,
  'an expired send claim cannot return to the queue'
);

select lives_ok(
  $sql$
    update public.notifications
    set status = 'unknown',
        lease_expires_at = null
    where id = 'fb000000-0000-4000-8000-000000000002'
  $sql$,
  'an expired send claim moves to unknown for reconciliation'
);

select throws_ok(
  $sql$
    update public.notifications
    set status = 'queued'
    where id = 'fb000000-0000-4000-8000-000000000002'
  $sql$,
  '23514',
  null::text,
  'an unknown outcome must be reconciled before retry'
);

select lives_ok(
  $sql$
    update public.notifications
    set status = 'delivered'
    where id = 'fb000000-0000-4000-8000-000000000001'
  $sql$,
  'an accepted notice can be marked delivered'
);

insert into public.notifications (
  id, event_id, audience, channel, status, recipient_ref, destination,
  template_locale, attempt_count, failure_code
)
values (
  'fd000000-0000-4000-8000-000000000001',
  'e1111111-1111-4111-8111-111111111111',
  'patient',
  'sms',
  'failed',
  'patient-13',
  '+639000000021',
  'en',
  1,
  'provider_timeout'
);

select lives_ok(
  $sql$
    update public.notifications
    set status = 'queued'
    where id = 'fd000000-0000-4000-8000-000000000001'
  $sql$,
  'a proven failure can return to the queue'
);

select throws_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count, provider_ref
    )
    values (
      'fc000000-0000-4000-8000-000000000002',
      'e1111111-1111-4111-8111-111111111111',
      'patient',
      'sms',
      'accepted',
      'patient-11',
      '+639000000020',
      'en',
      1,
      'provider-duplicate'
    )
  $sql$,
  '23505',
  null::text,
  'a provider reference is unique per channel'
);

select lives_ok(
  $sql$
    insert into public.notifications (
      id, event_id, audience, channel, status, recipient_ref, destination,
      template_locale, attempt_count, provider_ref
    )
    values (
      'fc000000-0000-4000-8000-000000000003',
      'e1111111-1111-4111-8111-111111111111',
      'patient',
      'email',
      'accepted',
      'patient-12',
      'fake@example.test',
      'en',
      1,
      'provider-duplicate'
    )
  $sql$,
  'the same provider reference may exist on the other channel'
);

select throws_ok(
  $sql$
    update public.notifications
    set attempt_count = attempt_count - 1
    where id = 'fa000000-0000-4000-8000-000000000002'
  $sql$,
  '23514',
  null::text,
  'attempt counts cannot decrease'
);

select * from finish();
rollback;
