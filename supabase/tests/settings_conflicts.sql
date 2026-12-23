begin;

create extension if not exists pgtap with schema extensions;

select plan(9);

delete from public.branch_hours;

insert into public.branches (id, name, time_zone, active, start_spacing_minutes, cleanup_minutes)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Branch A', 'Asia/Manila', true, 15, 10);

insert into public.services (id, name_en, name_tl, duration_minutes, active)
values ('11111111-1111-4111-8111-111111111111', 'Cleaning', 'Paglilinis', 30, true);

insert into public.branch_services (branch_id, service_id, duration_minutes, online_booking_enabled)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 30, true);

insert into public.branch_hours (branch_id, weekday, open_local, close_local)
select 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', d, '09:00', '17:00' from generate_series(1, 7) d;

-- Two visits a week ahead: 09:00-09:40 and 10:00-10:40 local.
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

select throws_ok(
  $$update public.branch_services set duration_minutes = 60 where branch_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'LB001', null, 'a length that runs into the next visit is refused');

select lives_ok(
  $$update public.branch_services set duration_minutes = 45 where branch_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'a longer length that still fits is saved');

select is(
  (select extract(epoch from ends_at - starts_at)::integer / 60 from public.appointments
   where id = 'a1111111-1111-4111-8111-111111111111'),
  55, 'the saved visit now reserves the new length and cleanup');

select throws_ok(
  $$update public.branches set cleanup_minutes = 30 where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'LB001', null, 'a cleanup time that no longer fits is refused');

select throws_ok(
  $$update public.branches set time_zone = 'Asia/Tokyo' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'LB001', null, 'a time zone change with saved visits is refused');

select throws_ok(
  $$update public.branches set active = false where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'LB001', null, 'switching off a branch with saved visits is refused');

select throws_ok(
  $$update public.services set active = false where id = '11111111-1111-4111-8111-111111111111'$$,
  'LB001', null, 'switching off a service with saved visits is refused');

select lives_ok(
  $$update public.branch_services set online_booking_enabled = false where branch_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'online booking can still be switched off');

update public.appointments set status = 'cancelled' where branch_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

select lives_ok(
  $$update public.branches set active = false where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  'the change saves once the visits are resolved');

select * from finish();

rollback;
