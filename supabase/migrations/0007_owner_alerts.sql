-- 0007: Owner alert intents for important clinic events

-- Yenyen's alert number comes from the active owner's verified auth phone.
-- The notification row stores only the event reference, never patient details.
create function public.owner_alert_destination()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(u.phone), '')
  from auth.users u
  join public.staff_profiles p on p.user_id = u.id
  where p.role = 'owner'
    and p.active
  order by p.user_id
  limit 1;
$$;

create function public.owner_alert_for_event(p_event_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_notification_id uuid := gen_random_uuid();
  v_destination text := public.owner_alert_destination();
begin
  insert into public.notifications (
    id,
    event_id,
    audience,
    channel,
    status,
    recipient_ref,
    destination,
    template_locale,
    attempt_count,
    attempt_due_at
  )
  values (
    v_notification_id,
    p_event_id,
    'owner',
    'sms',
    'queued',
    'owner',
    v_destination,
    'en',
    0,
    now()
  )
  on conflict (event_id, recipient_ref, channel) do nothing;

  select n.id
  into v_notification_id
  from public.notifications n
  where n.event_id = p_event_id
    and n.audience = 'owner'
    and n.channel = 'sms'
  limit 1;

  return v_notification_id;
end;
$$;

-- Queue one owner alert for the events named by FR-012. The audit event is
-- the durable idempotency key, so retries and replayed operations stay at one.
create function public.alert_owner_on_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.operation in (
    'appointment.requested',
    'appointment.cancelled',
    'appointment.rescheduled',
    'closure.created'
  ) then
    perform public.owner_alert_for_event(new.id);
  end if;

  return new;
end;
$$;

create trigger audit_events_owner_alerts
after insert on public.audit_events
for each row execute function public.alert_owner_on_audit_event();

-- A failed patient closure notice is itself a new durable event. Only that
-- failure creates an alert; a failed owner alert has no closure impact and
-- cannot re-enter this path.
create function public.alert_owner_on_failed_patient_notice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_branch_id uuid;
  v_event_id uuid;
begin
  if new.audience <> 'patient'
     or new.impact_closure_id is null
     or new.status <> 'failed'
     or old.status = 'failed' then
    return new;
  end if;

  select e.branch_id
  into v_branch_id
  from public.audit_events e
  where e.id = new.event_id;

  insert into public.audit_events (branch_id, actor_kind, operation, subject_id)
  values (v_branch_id, 'system', 'notification.failed', new.id)
  returning id into v_event_id;

  perform public.owner_alert_for_event(v_event_id);

  return new;
end;
$$;

create trigger notifications_owner_alert_on_failure
after update of status on public.notifications
for each row execute function public.alert_owner_on_failed_patient_notice();

revoke execute on function public.owner_alert_destination()
from public, anon, authenticated;
revoke execute on function public.owner_alert_for_event(uuid)
from public, anon, authenticated;
revoke execute on function public.alert_owner_on_audit_event()
from public, anon, authenticated;
revoke execute on function public.alert_owner_on_failed_patient_notice()
from public, anon, authenticated;
