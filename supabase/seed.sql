-- Fake demo clinic data. Applied by `supabase db reset --local`.
-- Never copy production or v1 patient records into this file.

-- Branches and treatments come from data/clinic.sql, loaded before this file.
-- SAMPLE OPEN DAYS for local testing only: the clinic has not said which days
-- belong to which branch. The sole dentist cannot be in two places at once.
delete from public.branch_hours
where branch_id in ('f1000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000002');

insert into public.branch_hours (branch_id, weekday, open_local, close_local)
values
  ('f1000000-0000-4000-8000-000000000001', 1, '10:30', '17:00'),
  ('f1000000-0000-4000-8000-000000000001', 3, '10:30', '17:00'),
  ('f1000000-0000-4000-8000-000000000001', 5, '10:30', '17:00'),
  ('f1000000-0000-4000-8000-000000000002', 7, '10:30', '17:00'),
  ('f1000000-0000-4000-8000-000000000002', 2, '10:30', '17:00'),
  ('f1000000-0000-4000-8000-000000000002', 4, '10:30', '17:00');

-- Fake recipients include phone-only, email-only and both-contact examples.
insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at,
  patient_name, patient_phone, patient_email, source
)
values
  (
    'f2000000-0000-4000-8000-000000000001',
    'f1000000-0000-4000-8000-000000000001',
    'ca7a1095-0000-4000-8000-000000000001',
    'pending',
    '2027-01-04 01:00+00',
    '2027-01-04 01:40+00',
    'Demo Pending Patient',
    '+639000001001',
    'demo-pending@example.test',
    'guest'
  ),
  (
    'f2000000-0000-4000-8000-000000000002',
    'f1000000-0000-4000-8000-000000000001',
    'ca7a1095-0000-4000-8000-000000000002',
    'confirmed',
    '2027-01-04 02:00+00',
    '2027-01-04 02:30+00',
    'Demo Confirmed Patient',
    '+639000001002',
    null,
    'staff'
  ),
  (
    'f2000000-0000-4000-8000-000000000003',
    'f1000000-0000-4000-8000-000000000002',
    'ca7a1095-0000-4000-8000-000000000001',
    'confirmed',
    '2027-01-05 01:00+00',
    '2027-01-05 01:40+00',
    'Demo Email Patient',
    null,
    'demo-email@example.test',
    'guest'
  ),
  (
    'f2000000-0000-4000-8000-000000000004',
    'f1000000-0000-4000-8000-000000000002',
    'ca7a1095-0000-4000-8000-000000000002',
    'confirmed',
    '2027-01-05 02:00+00',
    '2027-01-05 02:30+00',
    'Demo Phone Patient',
    '+639000001003',
    null,
    'staff'
  );

-- Local-only fake test login (owner), created by hand, not by this seed.
-- A database reset removes it. Never reuse outside local development.
-- email: owner@example.test
-- password: Local-eh42S4EBUBgL1!
