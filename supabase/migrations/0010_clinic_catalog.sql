-- 0010: Public clinic catalog and patient booking notes
--
-- The database is the single source for branch details, clinic contacts and the
-- treatment list shown on the public pages. Prices are a guide in whole pesos;
-- an empty price means "ask the clinic".

alter table public.branches
  add column address_en text,
  add column address_tl text,
  add column map_code text,
  add column sort_order integer not null default 0;

create table public.service_groups (
  id text primary key,
  name_en text not null check (btrim(name_en) <> ''),
  name_tl text not null check (btrim(name_tl) <> ''),
  sort_order integer not null default 0
);

alter table public.services
  add column group_id text references public.service_groups (id),
  add column subgroup_en text,
  add column subgroup_tl text,
  add column description_en text,
  add column description_tl text,
  add column price_min integer check (price_min >= 0),
  add column price_max integer,
  add column sort_order integer not null default 0,
  add column requires_note boolean not null default false,
  add constraint services_price_range check (
    price_max is null or (price_min is not null and price_max >= price_min)
  );

create index services_group_id_idx on public.services (group_id);

create table public.clinic_profile (
  singleton boolean primary key default true check (singleton),
  phone text,
  email text,
  messenger_url text,
  facebook_url text,
  instagram_url text
);

alter table public.service_groups enable row level security;
alter table public.clinic_profile enable row level security;

revoke all on public.service_groups, public.clinic_profile from public, anon, authenticated;
grant select on public.service_groups, public.clinic_profile to anon, authenticated;
grant insert, update, delete on public.service_groups, public.clinic_profile to authenticated;
grant all on public.service_groups, public.clinic_profile to service_role;

create policy service_groups_public_read on public.service_groups
for select to anon, authenticated
using (public.demo_access_allowed());

create policy service_groups_owner_all on public.service_groups
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

create policy clinic_profile_public_read on public.clinic_profile
for select to anon, authenticated
using (public.demo_access_allowed());

create policy clinic_profile_owner_all on public.clinic_profile
for all to authenticated
using (public.is_owner())
with check (public.is_owner());

-- What the patient typed for "another service" or a question. Branch staff read
-- it through the existing appointment policies; it never leaves that row.
alter table public.appointments
  add column patient_note text
    check (patient_note is null or char_length(patient_note) between 1 and 300);

-- Adding a parameter changes the signature, so the old function is replaced.
drop function public.request_guest_appointment(uuid, uuid, uuid, timestamptz, text, text, text);

create function public.request_guest_appointment(
  p_operation_key uuid,
  p_branch_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text,
  p_patient_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_digest text;
  v_replay uuid;
  v_time_zone text;
  v_duration integer;
  v_cleanup integer;
  v_online boolean;
  v_requires_note boolean;
  v_note text := nullif(btrim(coalesce(p_patient_note, '')), '');
  v_payload jsonb;
  v_local_date date;
begin
  if not public.demo_access_allowed() then
    raise exception 'Demo access is restricted.' using errcode = '42501';
  end if;

  if btrim(coalesce(p_patient_name, '')) = '' then
    raise exception 'A patient name is required.' using errcode = '23514';
  end if;

  if btrim(coalesce(p_patient_phone, '')) = ''
     and btrim(coalesce(p_patient_email, '')) = '' then
    raise exception 'A phone number or email address is required.' using errcode = '23514';
  end if;

  v_payload := jsonb_build_object(
    'branch', p_branch_id,
    'service', p_service_id,
    'starts_at', p_starts_at,
    'name', p_patient_name,
    'phone', p_patient_phone,
    'email', p_patient_email
  );
  -- Added only when present, so retries of note-free requests still match.
  if v_note is not null then
    v_payload := v_payload || jsonb_build_object('note', v_note);
  end if;
  v_digest := md5(v_payload::text);

  v_replay := public.begin_operation('booking.guest', p_operation_key, v_digest, v_id);
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select b.time_zone, bs.duration_minutes, b.cleanup_minutes, bs.online_booking_enabled,
    s.requires_note
  into v_time_zone, v_duration, v_cleanup, v_online, v_requires_note
  from public.branches b
  join public.branch_services bs
    on bs.branch_id = b.id
    and bs.service_id = p_service_id
  join public.services s on s.id = p_service_id
  where b.id = p_branch_id
    and b.active
    and s.active;

  if not found then
    raise exception 'This branch or service is not available.' using errcode = '23514';
  end if;

  if not v_online then
    raise exception 'This service is not open for online booking.' using errcode = '23514';
  end if;

  if v_requires_note and v_note is null then
    raise exception 'A message is required for this choice.' using errcode = '22004';
  end if;

  v_local_date := (p_starts_at at time zone v_time_zone)::date;
  perform public.lock_branch_dates(p_branch_id, array[v_local_date]);
  perform public.expire_branch_date(p_branch_id, v_local_date, v_time_zone);

  if not exists (
    select 1
    from public.get_available_slots(p_branch_id, p_service_id, v_local_date, true, null) s
    where s.starts_at = p_starts_at
  ) then
    raise exception 'The requested time is no longer available.' using errcode = '23514';
  end if;

  insert into public.appointments (
    id, branch_id, service_id, status, starts_at, ends_at,
    patient_name, patient_phone, patient_email, source, patient_note
  )
  values (
    v_id,
    p_branch_id,
    p_service_id,
    'pending',
    p_starts_at,
    p_starts_at + make_interval(mins => v_duration + v_cleanup),
    p_patient_name,
    nullif(btrim(p_patient_phone), ''),
    nullif(btrim(p_patient_email), ''),
    'guest',
    -- A note sent with an ordinary treatment is not kept: only ask for what is needed.
    case when v_requires_note then v_note end
  );

  insert into public.audit_events (branch_id, actor_kind, operation, subject_id)
  values (p_branch_id, 'guest', 'appointment.requested', v_id);

  return v_id;
end;
$$;

revoke execute on function public.request_guest_appointment(
  uuid, uuid, uuid, timestamptz, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.request_guest_appointment(
  uuid, uuid, uuid, timestamptz, text, text, text, text
) to anon, authenticated;
