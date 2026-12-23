-- 0004: Operation receipts, audit history, and durable delivery intents

create table public.operation_receipts (
  scope text not null check (btrim(scope) <> ''),
  key uuid not null,
  payload_digest text not null check (btrim(payload_digest) <> ''),
  result_ref uuid not null,
  primary key (scope, key)
);

create index operation_receipts_result_ref_idx
on public.operation_receipts (result_ref);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references public.branches (id),
  actor_user_id uuid references public.staff_profiles (user_id),
  actor_kind text not null check (actor_kind in ('staff', 'guest', 'system', 'provider')),
  operation text not null check (btrim(operation) <> ''),
  subject_id uuid not null,
  occurred_at timestamptz not null default now(),
  check (
    (actor_kind = 'staff' and actor_user_id is not null)
    or (actor_kind <> 'staff' and actor_user_id is null)
  )
);

create index audit_events_branch_occurred_idx
on public.audit_events (branch_id, occurred_at desc);

create index audit_events_subject_id_idx
on public.audit_events (subject_id);

create index audit_events_actor_user_id_idx
on public.audit_events (actor_user_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.audit_events (id),
  impact_closure_id uuid,
  impact_appointment_id uuid,
  audience text not null check (audience in ('patient', 'owner')),
  channel text not null check (channel in ('sms', 'email')),
  status text not null default 'queued'
    check (status in ('queued', 'sending', 'accepted', 'delivered', 'failed', 'unknown', 'skipped')),
  recipient_ref text not null check (btrim(recipient_ref) <> ''),
  destination text,
  template_locale text not null check (template_locale in ('en', 'tl')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  attempt_due_at timestamptz,
  lease_expires_at timestamptz,
  provider_ref text,
  failure_code text,
  check ((impact_closure_id is null) = (impact_appointment_id is null)),
  foreign key (impact_closure_id, impact_appointment_id)
    references public.closure_impacts (closure_id, appointment_id)
    on delete set null (impact_closure_id, impact_appointment_id),
  check (audience = 'patient' or channel = 'sms'),
  check (status <> 'sending' or lease_expires_at is not null),
  check (status <> 'sending' or destination is not null),
  check (lease_expires_at is null or status = 'sending'),
  check (status not in ('accepted', 'delivered') or provider_ref is not null),
  check (status <> 'failed' or failure_code is not null),
  unique (event_id, recipient_ref, channel),
  unique (channel, provider_ref)
);

create index notifications_claim_idx
on public.notifications (attempt_due_at, id)
where status = 'queued';

create index notifications_sending_lease_idx
on public.notifications (lease_expires_at)
where status = 'sending';

create index notifications_impact_idx
on public.notifications (impact_closure_id, impact_appointment_id);

-- A claim increments attempts once. Accepted and delivered notices are terminal;
-- an expired claim must be reconciled as unknown rather than silently retried.
create function public.guard_notification_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'delivered' and new.status <> 'delivered' then
    raise exception 'Delivered notices cannot change status.' using errcode = '23514';
  end if;

  if old.status = 'accepted' and new.status not in ('accepted', 'delivered') then
    raise exception 'Accepted notices cannot return to delivery.' using errcode = '23514';
  end if;

  if old.status = 'unknown' and new.status in ('queued', 'sending') then
    raise exception 'An unknown outcome must be reconciled before retry.' using errcode = '23514';
  end if;

  if new.status = 'sending' and old.status not in ('queued', 'sending') then
    raise exception 'Only queued work can be claimed for sending.' using errcode = '23514';
  end if;

  if new.attempt_count < old.attempt_count then
    raise exception 'Notification attempts cannot decrease.' using errcode = '23514';
  end if;

  if new.status = 'sending' and old.status <> 'sending' then
    if new.attempt_count <> old.attempt_count + 1 then
      raise exception 'A send claim increments attempts once.' using errcode = '23514';
    end if;

    if new.lease_expires_at <= now() then
      raise exception 'A new send claim needs a future lease.' using errcode = '23514';
    end if;
  elsif new.status <> 'sending' and new.attempt_count <> old.attempt_count then
    raise exception 'Attempts change only when claiming a send.' using errcode = '23514';
  end if;

  if old.status = 'sending' and new.status = 'sending'
     and old.lease_expires_at <= now() then
    raise exception 'An expired send claim cannot be renewed.' using errcode = '23514';
  end if;

  if old.status = 'sending' and new.status = 'queued' then
    if old.lease_expires_at is not null and old.lease_expires_at <= now() then
      raise exception 'An expired send claim must move to unknown.' using errcode = '23514';
    end if;

    raise exception 'A send claim must resolve before retry.' using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger notifications_guard_transition
before update on public.notifications
for each row execute function public.guard_notification_transition();

alter table public.operation_receipts enable row level security;
alter table public.audit_events enable row level security;
alter table public.notifications enable row level security;

grant select on public.audit_events, public.notifications to authenticated;

-- Receipts and delivery writes run through the server with the service role.
-- Staff views read through checked server endpoints; only the owner reads raw
-- audit and delivery rows directly.
create policy audit_events_owner_read on public.audit_events
for select to authenticated
using (public.is_owner());

create policy notifications_owner_read on public.notifications
for select to authenticated
using (public.is_owner());
