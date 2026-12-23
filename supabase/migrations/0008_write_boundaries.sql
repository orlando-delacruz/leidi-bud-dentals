-- 0008: Enforce booking and closure write boundaries
-- Direct table writes are removed from authenticated staff. Appointment,
-- closure, reopening and Messenger updates continue through protected
-- functions. Patient contact details are normalized and validated on every
-- appointment write.

-- Normalize the same separators the public form accepts, then reject values
-- that could never receive a message.
create function public.validate_appointment_contact()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_phone text;
  v_email text;
begin
  v_phone := nullif(
    regexp_replace(btrim(coalesce(new.patient_phone, '')), '[[:space:]()-]', '', 'g'),
    ''
  );
  v_email := nullif(btrim(coalesce(new.patient_email, '')), '');

  if v_phone is not null and v_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'Enter a valid phone number.' using errcode = '23514';
  end if;

  if v_email is not null
     and v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid email address.' using errcode = '23514';
  end if;

  if v_phone is null and v_email is null then
    raise exception 'A phone number or email address is required.' using errcode = '23514';
  end if;

  new.patient_phone := v_phone;
  new.patient_email := v_email;

  return new;
end;
$$;

create trigger appointments_validate_contact
before insert or update of patient_phone, patient_email on public.appointments
for each row execute function public.validate_appointment_contact();

revoke execute on function public.validate_appointment_contact()
from public, anon, authenticated;

-- One closure notice per visit and channel. Historical impact rows remain for
-- review, but a second send cannot create another notice for the same target.
create unique index notifications_patient_closure_notice_unique
on public.notifications (impact_closure_id, impact_appointment_id, channel)
where audience = 'patient' and impact_closure_id is not null;

-- Queue closure notices in one transaction. Only visits that are still active,
-- still at the closed branch, still on the closed local date, and not started
-- are eligible. Concurrent sends reuse the same notice through the unique
-- index above.
create function public.queue_closure_notices(
  p_event_id uuid,
  p_closure_id uuid,
  p_branch_id uuid,
  p_actor_user_id uuid,
  p_appointment_ids uuid[],
  p_channel text,
  p_locale text
)
returns table (appointment_id uuid, notification_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch_id uuid;
  v_local_date date;
  v_time_zone text;
  v_event_id uuid := coalesce(p_event_id, gen_random_uuid());
begin
  if p_channel not in ('sms', 'email') or p_locale not in ('en', 'tl') then
    raise exception 'Invalid delivery channel or language.' using errcode = '23514';
  end if;

  if p_appointment_ids is null or cardinality(p_appointment_ids) = 0 then
    return;
  end if;

  select c.branch_id, c.local_date, b.time_zone
  into v_branch_id, v_local_date, v_time_zone
  from public.closures c
  join public.branches b on b.id = c.branch_id
  where c.id = p_closure_id;

  if not found then
    return;
  end if;

  if p_branch_id is distinct from v_branch_id then
    raise exception 'Closure branch does not match.' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock_shared(hashtext('clinic_schedule'));
  perform public.lock_branch_dates(v_branch_id, array[v_local_date]);

  -- Honor a reopen that won the lock race.
  if not exists (select 1 from public.closures c where c.id = p_closure_id) then
    return;
  end if;

  if not exists (
    select 1
    from public.closure_impacts ci
    join public.appointments a on a.id = ci.appointment_id
    where ci.closure_id = p_closure_id
      and a.id = any(p_appointment_ids)
      and a.status in ('pending', 'confirmed')
      and a.branch_id = v_branch_id
      and a.starts_at > now()
      and (a.starts_at at time zone v_time_zone)::date = v_local_date
  ) then
    return;
  end if;

  insert into public.audit_events (
    id, branch_id, actor_user_id, actor_kind, operation, subject_id
  )
  values (
    v_event_id,
    v_branch_id,
    p_actor_user_id,
    case when p_actor_user_id is null then 'system' else 'staff' end,
    'closure.notices_queued',
    p_closure_id
  )
  on conflict (id) do nothing;

  insert into public.notifications (
    id, event_id, impact_closure_id, impact_appointment_id, audience, channel,
    status, recipient_ref, destination, template_locale, attempt_count, attempt_due_at
  )
  select
    gen_random_uuid(),
    v_event_id,
    p_closure_id,
    eligible.id,
    'patient',
    p_channel,
    case when eligible.destination is null then 'skipped' else 'queued' end,
    eligible.id::text,
    eligible.destination,
    p_locale,
    0,
    case when eligible.destination is null then null else now() end
  from (
    select
      a.id,
      case
        when p_channel = 'sms' then nullif(btrim(a.patient_phone), '')
        else nullif(btrim(a.patient_email), '')
      end as destination
    from public.closure_impacts ci
    join public.appointments a on a.id = ci.appointment_id
    where ci.closure_id = p_closure_id
      and a.id = any(p_appointment_ids)
      and a.status in ('pending', 'confirmed')
      and a.branch_id = v_branch_id
      and a.starts_at > now()
      and (a.starts_at at time zone v_time_zone)::date = v_local_date
  ) eligible
  on conflict (impact_closure_id, impact_appointment_id, channel)
    where audience = 'patient' and impact_closure_id is not null
    do nothing;

  return query
  select n.impact_appointment_id, n.id, n.status
  from public.notifications n
  where n.impact_closure_id = p_closure_id
    and n.impact_appointment_id = any(p_appointment_ids)
    and n.channel = p_channel
    and n.audience = 'patient'
  order by n.impact_appointment_id;
end;
$$;

-- Recording manual Messenger follow-up used to be a direct table update. Keep
-- the same action behind a branch-checked function with replay and audit.
create function public.record_closure_messenger(
  p_operation_key uuid,
  p_closure_id uuid,
  p_appointment_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_branch_id uuid;
  v_digest text;
  v_replay uuid;
begin
  select c.branch_id
  into v_branch_id
  from public.closures c
  where c.id = p_closure_id;

  if not found then
    raise exception 'Closure not found.' using errcode = 'P0002';
  end if;

  if not public.has_branch_access(v_branch_id) then
    raise exception 'Branch access is required.' using errcode = '42501';
  end if;

  v_digest := md5(jsonb_build_object(
    'closure', p_closure_id,
    'appointment', p_appointment_id
  )::text);

  v_replay := public.begin_operation(
    'closure.messenger:' || v_actor::text,
    p_operation_key,
    v_digest,
    p_appointment_id
  );
  if v_replay is not null then
    return v_replay;
  end if;

  update public.closure_impacts
  set messenger_recorded_at = now(),
      messenger_recorded_by = v_actor
  where closure_id = p_closure_id
    and appointment_id = p_appointment_id;

  if not found then
    raise exception 'Closure impact not found.' using errcode = 'P0002';
  end if;

  insert into public.audit_events (
    branch_id, actor_user_id, actor_kind, operation, subject_id
  )
  values (
    v_branch_id,
    v_actor,
    'staff',
    'closure.messenger_recorded',
    p_appointment_id
  );

  return p_appointment_id;
end;
$$;

-- Staff and owner pages read these tables directly but mutate only through the
-- functions above. Service-role server work keeps its own grants.
revoke insert, update, delete on public.appointments
from public, anon, authenticated;
revoke insert, update, delete on public.closures
from public, anon, authenticated;
revoke insert, update, delete on public.closure_impacts
from public, anon, authenticated;

revoke execute on function public.queue_closure_notices(
  uuid, uuid, uuid, uuid, uuid[], text, text
) from public, anon, authenticated;
grant execute on function public.queue_closure_notices(
  uuid, uuid, uuid, uuid, uuid[], text, text
) to service_role;

revoke execute on function public.record_closure_messenger(uuid, uuid, uuid)
from public, anon, authenticated;
grant execute on function public.record_closure_messenger(uuid, uuid, uuid)
to authenticated, service_role;
