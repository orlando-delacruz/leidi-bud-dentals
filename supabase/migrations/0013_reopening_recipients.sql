-- 0013: Remember who was told about a closure before the date is reopened.
-- Reopening deletes the closure and its impacts, so these rows are what allow
-- a follow-up to those patients only.

create table public.reopening_recipients (
  event_id uuid not null references public.audit_events (id) on delete cascade,
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  branch_id uuid not null references public.branches (id) on delete cascade,
  local_date date not null,
  primary key (event_id, appointment_id)
);

create index reopening_recipients_branch_date_idx
on public.reopening_recipients (branch_id, local_date);

alter table public.reopening_recipients enable row level security;

revoke all on public.reopening_recipients from anon, authenticated;
grant select on public.reopening_recipients to authenticated;

create policy reopening_recipients_staff_read on public.reopening_recipients
for select to authenticated
using (public.has_branch_access(branch_id));

create or replace function public.reopen_closure(p_operation_key uuid, p_closure_id uuid)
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
  v_event_id uuid;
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
  values (v_branch_id, v_actor, 'staff', 'closure.reopened', p_closure_id)
  returning id into v_event_id;

  -- Told means a message the provider accepted, or a recorded Messenger follow-up.
  insert into public.reopening_recipients (event_id, appointment_id, branch_id, local_date)
  select v_event_id, ci.appointment_id, v_branch_id, v_local_date
  from public.closure_impacts ci
  where ci.closure_id = p_closure_id
    and (
      ci.messenger_recorded_at is not null
      or exists (
        select 1
        from public.notifications n
        where n.impact_closure_id = ci.closure_id
          and n.impact_appointment_id = ci.appointment_id
          and n.status in ('accepted', 'delivered')
      )
    );

  delete from public.closures where id = p_closure_id;

  return p_closure_id;
end;
$$;
