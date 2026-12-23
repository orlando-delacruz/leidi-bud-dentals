-- 0005: Scheduling transactions
-- Writers take the shared clinic lock, then branch/date locks in sorted order.
-- Timing edits take the exclusive clinic lock and block concurrent writes.

create function public.begin_operation(
  p_scope text,
  p_key uuid,
  p_digest text,
  p_result_ref uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_digest text;
  v_result uuid;
begin
  insert into public.operation_receipts (scope, key, payload_digest, result_ref)
  values (p_scope, p_key, p_digest, p_result_ref)
  on conflict (scope, key) do nothing;

  if found then
    return null;
  end if;

  select r.payload_digest, r.result_ref
  into v_digest, v_result
  from public.operation_receipts r
  where r.scope = p_scope
    and r.key = p_key;

  if v_digest <> p_digest then
    raise exception 'Operation key reused with different input.' using errcode = '23505';
  end if;

  return v_result;
end;
$$;

create function public.lock_branch_dates(p_branch_id uuid, p_dates date[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date;
begin
  for v_date in
    select distinct d from unnest(p_dates) as d order by d
  loop
    perform pg_advisory_xact_lock(
      hashtext(p_branch_id::text),
      (v_date - date '2000-01-01')
    );
  end loop;
end;
$$;

create function public.expire_pending_appointments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.appointments
    set status = 'expired'
    where status = 'pending'
      and starts_at <= now()
    returning id, branch_id
  ),
  audited as (
    insert into public.audit_events (branch_id, actor_kind, operation, subject_id)
    select branch_id, 'system', 'appointment.expired', id
    from expired
  )
  select count(*) into v_count from expired;

  return v_count;
end;
$$;

create function public.expire_branch_date(
  p_branch_id uuid,
  p_local_date date,
  p_time_zone text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.appointments
    set status = 'expired'
    where branch_id = p_branch_id
      and status = 'pending'
      and starts_at <= now()
      and (starts_at at time zone p_time_zone)::date = p_local_date
    returning id, branch_id
  ),
  audited as (
    insert into public.audit_events (branch_id, actor_kind, operation, subject_id)
    select branch_id, 'system', 'appointment.expired', id
    from expired
  )
  select count(*) into v_count from expired;

  return v_count;
end;
$$;

create function public.get_available_slots(
  p_branch_id uuid,
  p_service_id uuid,
  p_local_date date,
  p_online_only boolean default true,
  p_exclude_appointment_id uuid default null
)
returns table (starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with config as (
    select
      b.time_zone,
      b.start_spacing_minutes,
      b.cleanup_minutes,
      bs.duration_minutes
    from public.branches b
    join public.branch_services bs
      on bs.branch_id = b.id
      and bs.service_id = p_service_id
    join public.services s on s.id = p_service_id
    where b.id = p_branch_id
      and b.active
      and s.active
      and (not p_online_only or bs.online_booking_enabled)
      and p_local_date between (now() at time zone b.time_zone)::date
        and (now() at time zone b.time_zone)::date + 60
  ),
  windows as (
    select h.open_local, h.close_local
    from public.branch_hours h
    where h.branch_id = p_branch_id
      and h.weekday = extract(isodow from p_local_date)::integer
  ),
  generated as (
    select
      (slot_local at time zone c.time_zone) as slot_start,
      ((slot_local + make_interval(mins => c.duration_minutes + c.cleanup_minutes))
        at time zone c.time_zone) as slot_end
    from config c
    cross join windows w
    cross join lateral generate_series(
      p_local_date + w.open_local,
      p_local_date + w.close_local
        - make_interval(mins => c.duration_minutes + c.cleanup_minutes),
      make_interval(mins => c.start_spacing_minutes)
    ) as slot_local
  )
  select g.slot_start
  from generated g
  where not exists (
    select 1
    from public.closures c
    where c.branch_id = p_branch_id
      and c.local_date = p_local_date
  )
  and not exists (
    select 1
    from public.appointments a
    where a.branch_id = p_branch_id
      and a.status in ('pending', 'confirmed')
      and (p_exclude_appointment_id is null or a.id <> p_exclude_appointment_id)
      and tstzrange(a.starts_at, a.ends_at, '[)')
        && tstzrange(g.slot_start, g.slot_end, '[)')
  )
  order by g.slot_start;
$$;

create function public.request_guest_appointment(
  p_operation_key uuid,
  p_branch_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text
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
  v_local_date date;
begin
  if btrim(coalesce(p_patient_name, '')) = '' then
    raise exception 'A patient name is required.' using errcode = '23514';
  end if;

  if btrim(coalesce(p_patient_phone, '')) = ''
     and btrim(coalesce(p_patient_email, '')) = '' then
    raise exception 'A phone number or email address is required.' using errcode = '23514';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'service', p_service_id,
    'starts_at', p_starts_at,
    'name', p_patient_name,
    'phone', p_patient_phone,
    'email', p_patient_email
  )::text);

  v_replay := public.begin_operation('booking.guest', p_operation_key, v_digest, v_id);
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select b.time_zone, bs.duration_minutes, b.cleanup_minutes, bs.online_booking_enabled
  into v_time_zone, v_duration, v_cleanup, v_online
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
    patient_name, patient_phone, patient_email, source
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
    'guest'
  );

  insert into public.audit_events (branch_id, actor_kind, operation, subject_id)
  values (p_branch_id, 'guest', 'appointment.requested', v_id);

  return v_id;
end;
$$;

create function public.create_staff_appointment(
  p_operation_key uuid,
  p_branch_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz,
  p_patient_name text,
  p_patient_phone text,
  p_patient_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_time_zone text;
  v_duration integer;
  v_cleanup integer;
  v_local_date date;
begin
  if btrim(coalesce(p_patient_name, '')) = '' then
    raise exception 'A patient name is required.' using errcode = '23514';
  end if;

  if btrim(coalesce(p_patient_phone, '')) = ''
     and btrim(coalesce(p_patient_email, '')) = '' then
    raise exception 'A phone number or email address is required.' using errcode = '23514';
  end if;

  if not public.has_branch_access(p_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'service', p_service_id,
    'starts_at', p_starts_at,
    'name', p_patient_name,
    'phone', p_patient_phone,
    'email', p_patient_email
  )::text);

  v_replay := public.begin_operation(
    'appointment.create.staff:' || v_actor::text,
    p_operation_key,
    v_digest,
    v_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select b.time_zone, bs.duration_minutes, b.cleanup_minutes
  into v_time_zone, v_duration, v_cleanup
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

  v_local_date := (p_starts_at at time zone v_time_zone)::date;
  perform public.lock_branch_dates(p_branch_id, array[v_local_date]);
  perform public.expire_branch_date(p_branch_id, v_local_date, v_time_zone);

  if not exists (
    select 1
    from public.get_available_slots(p_branch_id, p_service_id, v_local_date, false, null) s
    where s.starts_at = p_starts_at
  ) then
    raise exception 'The requested time is no longer available.' using errcode = '23514';
  end if;

  insert into public.appointments (
    id, branch_id, service_id, status, starts_at, ends_at,
    patient_name, patient_phone, patient_email, source
  )
  values (
    v_id,
    p_branch_id,
    p_service_id,
    'confirmed',
    p_starts_at,
    p_starts_at + make_interval(mins => v_duration + v_cleanup),
    p_patient_name,
    nullif(btrim(p_patient_phone), ''),
    nullif(btrim(p_patient_email), ''),
    'staff'
  );

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'appointment.created', v_id);

  return v_id;
end;
$$;

create function public.confirm_appointment(p_operation_key uuid, p_appointment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_branch_id uuid;
  v_time_zone text;
  v_status text;
  v_starts_at timestamptz;
  v_local_date date;
begin
  v_digest := md5(jsonb_build_object(
    'appointment', p_appointment_id,
    'action', 'confirm'
  )::text);

  v_replay := public.begin_operation(
    'appointment.confirm:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_appointment_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select a.branch_id, b.time_zone
  into v_branch_id, v_time_zone
  from public.appointments a
  join public.branches b on b.id = a.branch_id
  where a.id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  if not public.has_branch_access(v_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  v_local_date := (
    (select starts_at from public.appointments where id = p_appointment_id)
    at time zone v_time_zone
  )::date;
  perform public.lock_branch_dates(v_branch_id, array[v_local_date]);

  select a.status, a.starts_at
  into v_status, v_starts_at
  from public.appointments a
  where a.id = p_appointment_id
  for update;

  if v_status <> 'pending' then
    raise exception 'Only pending requests can be confirmed.' using errcode = '23514';
  end if;

  if v_starts_at <= now() then
    raise exception 'This request has already started.' using errcode = '23514';
  end if;

  update public.appointments
  set status = 'confirmed'
  where id = p_appointment_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (v_branch_id, v_actor, 'staff', 'appointment.confirmed', p_appointment_id);

  return p_appointment_id;
end;
$$;

create function public.decline_appointment(p_operation_key uuid, p_appointment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_branch_id uuid;
  v_time_zone text;
  v_status text;
  v_local_date date;
begin
  v_digest := md5(jsonb_build_object(
    'appointment', p_appointment_id,
    'action', 'decline'
  )::text);

  v_replay := public.begin_operation(
    'appointment.decline:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_appointment_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select a.branch_id, b.time_zone
  into v_branch_id, v_time_zone
  from public.appointments a
  join public.branches b on b.id = a.branch_id
  where a.id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  if not public.has_branch_access(v_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  v_local_date := (
    (select starts_at from public.appointments where id = p_appointment_id)
    at time zone v_time_zone
  )::date;
  perform public.lock_branch_dates(v_branch_id, array[v_local_date]);

  select a.status
  into v_status
  from public.appointments a
  where a.id = p_appointment_id
  for update;

  if v_status <> 'pending' then
    raise exception 'Only pending requests can be declined.' using errcode = '23514';
  end if;

  update public.appointments
  set status = 'declined'
  where id = p_appointment_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (v_branch_id, v_actor, 'staff', 'appointment.declined', p_appointment_id);

  return p_appointment_id;
end;
$$;

create function public.cancel_appointment(p_operation_key uuid, p_appointment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_branch_id uuid;
  v_time_zone text;
  v_status text;
  v_starts_at timestamptz;
  v_local_date date;
begin
  v_digest := md5(jsonb_build_object(
    'appointment', p_appointment_id,
    'action', 'cancel'
  )::text);

  v_replay := public.begin_operation(
    'appointment.cancel:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_appointment_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select a.branch_id, b.time_zone
  into v_branch_id, v_time_zone
  from public.appointments a
  join public.branches b on b.id = a.branch_id
  where a.id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  if not public.has_branch_access(v_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  v_local_date := (
    (select starts_at from public.appointments where id = p_appointment_id)
    at time zone v_time_zone
  )::date;
  perform public.lock_branch_dates(v_branch_id, array[v_local_date]);

  select a.status, a.starts_at
  into v_status, v_starts_at
  from public.appointments a
  where a.id = p_appointment_id
  for update;

  if v_status not in ('pending', 'confirmed') then
    raise exception 'Only an active visit can be cancelled.' using errcode = '23514';
  end if;

  if v_starts_at <= now() then
    raise exception 'Only a future visit can be cancelled.' using errcode = '23514';
  end if;

  update public.appointments
  set status = 'cancelled'
  where id = p_appointment_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (v_branch_id, v_actor, 'staff', 'appointment.cancelled', p_appointment_id);

  return p_appointment_id;
end;
$$;

create function public.reschedule_appointment(
  p_operation_key uuid,
  p_appointment_id uuid,
  p_branch_id uuid,
  p_service_id uuid,
  p_starts_at timestamptz
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_old_branch_id uuid;
  v_old_time_zone text;
  v_old_status text;
  v_old_starts_at timestamptz;
  v_old_local_date date;
  v_new_time_zone text;
  v_new_duration integer;
  v_new_cleanup integer;
  v_new_local_date date;
  v_lock record;
begin
  v_digest := md5(jsonb_build_object(
    'appointment', p_appointment_id,
    'branch', p_branch_id,
    'service', p_service_id,
    'starts_at', p_starts_at
  )::text);

  v_replay := public.begin_operation(
    'appointment.reschedule:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_appointment_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select a.branch_id, b.time_zone, a.status, a.starts_at
  into v_old_branch_id, v_old_time_zone, v_old_status, v_old_starts_at
  from public.appointments a
  join public.branches b on b.id = a.branch_id
  where a.id = p_appointment_id;

  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  if not public.has_branch_access(v_old_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  if v_old_status not in ('pending', 'confirmed') or v_old_starts_at <= now() then
    raise exception 'Only an active future visit can be rescheduled.' using errcode = '23514';
  end if;

  if p_branch_id <> v_old_branch_id and not public.is_owner() then
    raise exception 'Only the owner may move a visit across branches.' using errcode = '42501';
  end if;

  select b.time_zone, bs.duration_minutes, b.cleanup_minutes
  into v_new_time_zone, v_new_duration, v_new_cleanup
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

  v_old_local_date := (v_old_starts_at at time zone v_old_time_zone)::date;
  v_new_local_date := (p_starts_at at time zone v_new_time_zone)::date;

  for v_lock in
    select branch_id, local_date
    from (
      values
        (v_old_branch_id, v_old_local_date),
        (p_branch_id, v_new_local_date)
    ) as l(branch_id, local_date)
    order by branch_id, local_date
  loop
    perform public.lock_branch_dates(v_lock.branch_id, array[v_lock.local_date]);
  end loop;

  select a.status, a.starts_at
  into v_old_status, v_old_starts_at
  from public.appointments a
  where a.id = p_appointment_id
  for update;

  if v_old_status not in ('pending', 'confirmed') or v_old_starts_at <= now() then
    raise exception 'Only an active future visit can be rescheduled.' using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.get_available_slots(
      p_branch_id,
      p_service_id,
      v_new_local_date,
      false,
      p_appointment_id
    ) s
    where s.starts_at = p_starts_at
  ) then
    raise exception 'The requested time is no longer available.' using errcode = '23514';
  end if;

  update public.appointments
  set branch_id = p_branch_id,
      service_id = p_service_id,
      starts_at = p_starts_at,
      ends_at = p_starts_at + make_interval(mins => v_new_duration + v_new_cleanup)
  where id = p_appointment_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'appointment.rescheduled', p_appointment_id);

  return p_appointment_id;
end;
$$;

create function public.save_closure(
  p_operation_key uuid,
  p_branch_id uuid,
  p_local_date date
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_closure_id uuid := gen_random_uuid();
  v_digest text;
  v_replay uuid;
  v_time_zone text;
begin
  if not public.has_branch_access(p_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  select b.time_zone into v_time_zone
  from public.branches b
  where b.id = p_branch_id and b.active;

  if not found then
    raise exception 'Branch not found.' using errcode = 'P0002';
  end if;

  if p_local_date < (now() at time zone v_time_zone)::date then
    raise exception 'A closure cannot be placed in the past.' using errcode = '23514';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'local_date', p_local_date
  )::text);

  v_replay := public.begin_operation(
    'closure.save:' || v_actor::text,
    p_operation_key,
    v_digest,
    v_closure_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));
  perform public.lock_branch_dates(p_branch_id, array[p_local_date]);

  insert into public.closures (id, branch_id, local_date)
  values (v_closure_id, p_branch_id, p_local_date);

  insert into public.closure_impacts (closure_id, appointment_id)
  select v_closure_id, a.id
  from public.appointments a
  where a.branch_id = p_branch_id
    and a.status in ('pending', 'confirmed')
    and a.starts_at > now()
    and (a.starts_at at time zone v_time_zone)::date = p_local_date;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'closure.created', v_closure_id);

  return v_closure_id;
end;
$$;

create function public.reopen_closure(p_operation_key uuid, p_closure_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
  v_branch_id uuid;
  v_local_date date;
begin
  if not public.is_owner() then
    raise exception 'Only the owner may reopen a closure.' using errcode = '42501';
  end if;

  v_digest := md5(jsonb_build_object('closure', p_closure_id)::text);

  v_replay := public.begin_operation(
    'closure.reopen:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_closure_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));

  select c.branch_id, c.local_date
  into v_branch_id, v_local_date
  from public.closures c
  where c.id = p_closure_id;

  if not found then
    raise exception 'Closure not found.' using errcode = 'P0002';
  end if;

  perform public.lock_branch_dates(v_branch_id, array[v_local_date]);

  update public.notifications n
  set status = 'skipped'
  from public.closure_impacts ci
  where ci.closure_id = p_closure_id
    and n.impact_closure_id = ci.closure_id
    and n.impact_appointment_id = ci.appointment_id
    and n.status = 'queued';

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (v_branch_id, v_actor, 'staff', 'closure.reopened', p_closure_id);

  delete from public.closures where id = p_closure_id;

  return p_closure_id;
end;
$$;

create function public.save_branch_timing(
  p_operation_key uuid,
  p_branch_id uuid,
  p_start_spacing_minutes integer,
  p_cleanup_minutes integer,
  p_hours jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_digest text;
  v_replay uuid;
begin
  if not public.is_owner() then
    raise exception 'Only the owner may change clinic timing.' using errcode = '42501';
  end if;

  if p_start_spacing_minutes <= 0 or p_cleanup_minutes < 0 then
    raise exception 'Invalid timing values.' using errcode = '23514';
  end if;

  if jsonb_typeof(p_hours) <> 'array' then
    raise exception 'Branch hours must be a JSON array.' using errcode = '23514';
  end if;

  v_digest := md5(jsonb_build_object(
    'branch', p_branch_id,
    'spacing', p_start_spacing_minutes,
    'cleanup', p_cleanup_minutes,
    'hours', p_hours
  )::text);

  v_replay := public.begin_operation(
    'branch.timing:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_branch_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  perform pg_advisory_xact_lock(hashtext('clinic_schedule'));

  if not exists (select 1 from public.branches b where b.id = p_branch_id) then
    raise exception 'Branch not found.' using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.appointments a
    join public.branches b on b.id = a.branch_id
    where a.branch_id = p_branch_id
      and a.status in ('pending', 'confirmed')
      and a.starts_at > now()
      and not exists (
        select 1
        from jsonb_to_recordset(p_hours)
          as h(weekday integer, open_local time, close_local time)
        where h.weekday = extract(isodow from (a.starts_at at time zone b.time_zone))::integer
          and (a.starts_at at time zone b.time_zone)::date
            = (a.ends_at at time zone b.time_zone)::date
          and (a.starts_at at time zone b.time_zone)::time >= h.open_local
          and (a.ends_at at time zone b.time_zone)::time <= h.close_local
      )
  ) then
    raise exception 'Schedule change conflicts with saved visits.' using errcode = '23514';
  end if;

  delete from public.branch_hours where branch_id = p_branch_id;

  insert into public.branch_hours (branch_id, weekday, open_local, close_local)
  select p_branch_id, h.weekday, h.open_local, h.close_local
  from jsonb_to_recordset(p_hours)
    as h(weekday integer, open_local time, close_local time);

  update public.branches
  set start_spacing_minutes = p_start_spacing_minutes,
      cleanup_minutes = p_cleanup_minutes
  where id = p_branch_id;

  insert into public.audit_events (branch_id, actor_user_id, actor_kind, operation, subject_id)
  values (p_branch_id, v_actor, 'staff', 'branch.timing_changed', p_branch_id);

  return p_branch_id;
end;
$$;

revoke execute on function public.begin_operation(text, uuid, text, uuid) from public, anon, authenticated;
revoke execute on function public.lock_branch_dates(uuid, date[]) from public, anon, authenticated;
revoke execute on function public.expire_branch_date(uuid, date, text) from public, anon, authenticated;
revoke execute on function public.expire_pending_appointments() from public, anon, authenticated;
revoke execute on function public.get_available_slots(uuid, uuid, date, boolean, uuid) from public, anon, authenticated;
revoke execute on function public.request_guest_appointment(uuid, uuid, uuid, timestamptz, text, text, text) from public, anon, authenticated;
revoke execute on function public.create_staff_appointment(uuid, uuid, uuid, timestamptz, text, text, text) from public, anon, authenticated;
revoke execute on function public.confirm_appointment(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.decline_appointment(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.cancel_appointment(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.reschedule_appointment(uuid, uuid, uuid, uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.save_closure(uuid, uuid, date) from public, anon, authenticated;
revoke execute on function public.reopen_closure(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.save_branch_timing(uuid, uuid, integer, integer, jsonb) from public, anon, authenticated;

grant execute on function public.get_available_slots(uuid, uuid, date, boolean, uuid)
to anon, authenticated;
grant execute on function public.request_guest_appointment(uuid, uuid, uuid, timestamptz, text, text, text)
to anon, authenticated;
grant execute on function public.create_staff_appointment(uuid, uuid, uuid, timestamptz, text, text, text)
to authenticated;
grant execute on function public.confirm_appointment(uuid, uuid) to authenticated;
grant execute on function public.decline_appointment(uuid, uuid) to authenticated;
grant execute on function public.cancel_appointment(uuid, uuid) to authenticated;
grant execute on function public.reschedule_appointment(uuid, uuid, uuid, uuid, timestamptz)
to authenticated;
grant execute on function public.save_closure(uuid, uuid, date) to authenticated;
grant execute on function public.reopen_closure(uuid, uuid) to authenticated;
grant execute on function public.save_branch_timing(uuid, uuid, integer, integer, jsonb)
to authenticated;
grant execute on function public.expire_pending_appointments()
to authenticated, service_role;
