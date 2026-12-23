begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

delete from public.appointments;
delete from public.branches;

insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Branch B', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 30, true);

-- A is open on the weekday of (today + 7), B on the weekday of (today + 8).
insert into public.branch_hours (branch_id, weekday, open_local, close_local)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', extract(isodow from current_date + 7)::integer, '09:00', '17:00'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', extract(isodow from current_date + 8)::integer, '09:00', '17:00');

insert into auth.users (id, email)
values ('99999999-9999-4999-8999-999999999999', 'owner@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values ('99999999-9999-4999-8999-999999999999', 'owner', false, true);

select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);

select lives_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 7,
    '[{"open_local":"10:00","close_local":"11:00"},{"open_local":"13:00","close_local":"14:00"}]')$$,
  'the owner saves one-day hours with a break');

select is(
  (select count(*)::integer from public.get_available_slots(
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', current_date + 7)),
  4, 'only the one-day windows offer times');

select throws_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 8,
    '[{"open_local":"10:00","close_local":"11:00"}]')$$,
  '23P01', null, 'one-day hours cannot overlap the other branch');

select lives_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 8,
    '[{"open_local":"18:00","close_local":"20:00"}]')$$,
  'a closed weekday can be opened outside the other branch hours');

select throws_ok(
  $$insert into public.branch_hours (branch_id, weekday, open_local, close_local)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', extract(isodow from current_date + 7)::integer, '10:00', '10:30')$$,
  '23P01', null, 'weekly hours cannot overlap one-day hours of the other branch');

select throws_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date - 1, '[]')$$,
  '23514', null, 'the past cannot be changed');

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at, patient_name, patient_phone, source
)
values (
  'a1111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111', 'confirmed',
  ((current_date + 7) + time '10:00') at time zone 'Asia/Manila',
  ((current_date + 7) + time '10:40') at time zone 'Asia/Manila',
  'Test Patient', '+639000000000', 'staff'
);

select throws_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 7,
    '[{"open_local":"13:00","close_local":"14:00"}]')$$,
  'LB001', null, 'hours that drop a saved visit are refused');

select lives_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 7, '[]')$$,
  'removing one-day hours is saved');

select is(
  (select count(*)::integer from public.branch_windows('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 7)
   where open_local = '09:00' and close_local = '17:00'),
  1, 'the weekly hours are back');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000000","role":"authenticated"}', true);

select throws_ok(
  $$select public.save_date_hours(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 7, '[]')$$,
  '42501', null, 'only the owner may change one-day hours');

select * from finish();

rollback;
