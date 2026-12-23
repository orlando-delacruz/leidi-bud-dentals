begin;

create extension if not exists pgtap with schema extensions;

select plan(3);

delete from public.appointments;
delete from public.branches;

insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true);

insert into public.appointments (
  id, branch_id, service_id, status, starts_at, ends_at, patient_name, patient_phone, source
)
select v.id::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
  'confirmed',
  ((current_date + 7) + v.at_local) at time zone 'Asia/Manila',
  ((current_date + 7) + v.at_local + interval '40 minutes') at time zone 'Asia/Manila',
  'Test Patient', '+639000000000', 'staff'
from (values
  ('a1111111-1111-4111-8111-111111111111', time '09:00'),
  ('a2222222-2222-4222-8222-222222222222', time '10:00')
) as v(id, at_local);

insert into auth.users (id, email)
values ('99999999-9999-4999-8999-999999999999', 'owner@example.test');

insert into public.staff_profiles (user_id, role, password_change_required, active)
values ('99999999-9999-4999-8999-999999999999', 'owner', false, true);

select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated"}', true);

select public.save_closure(gen_random_uuid(), 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', current_date + 7);

-- Only the first patient was told, by Messenger.
select public.record_closure_messenger(gen_random_uuid(), c.id, 'a1111111-1111-4111-8111-111111111111')
from public.closures c;

select public.reopen_closure(gen_random_uuid(), c.id) from public.closures c;

select is((select count(*)::integer from public.closures), 0, 'the date is open again');

select results_eq(
  'select appointment_id from public.reopening_recipients',
  $$values ('a1111111-1111-4111-8111-111111111111'::uuid)$$,
  'only the patient who was told is kept for a follow-up');

select is(
  (select local_date from public.reopening_recipients), current_date + 7,
  'the closed date is kept');

select * from finish();

rollback;
