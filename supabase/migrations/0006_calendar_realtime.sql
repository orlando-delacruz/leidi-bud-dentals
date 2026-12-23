-- 0006: Private branch-scoped calendar invalidation

-- The signal carries only the branch, local date and operation. Patient details
-- are fetched through the authorized calendar read after the signal arrives.
create function public.broadcast_calendar_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_time_zone text;
  new_time_zone text;
  old_topic text;
  new_topic text;
  old_local_date date;
  new_local_date date;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    select b.time_zone
    into old_time_zone
    from public.branches b
    where b.id = old.branch_id;

    if old_time_zone is not null then
      old_local_date := (old.starts_at at time zone old_time_zone)::date;
      old_topic := 'branch:' || old.branch_id::text;
    end if;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    select b.time_zone
    into new_time_zone
    from public.branches b
    where b.id = new.branch_id;

    if new_time_zone is not null then
      new_local_date := (new.starts_at at time zone new_time_zone)::date;
      new_topic := 'branch:' || new.branch_id::text;
    end if;
  end if;

  -- A move across branches or dates invalidates both affected days. Other
  -- changes invalidate the current day once.
  if old_topic is not null
     and (
       new_topic is null
       or old_topic <> new_topic
       or old_local_date <> new_local_date
     ) then
    perform realtime.send(
      jsonb_build_object(
        'branchId', old.branch_id,
        'date', old_local_date,
        'operation', lower(tg_op)
      ),
      'calendar-changed',
      old_topic,
      true
    );
  end if;

  if new_topic is not null then
    perform realtime.send(
      jsonb_build_object(
        'branchId', new.branch_id,
        'date', new_local_date,
        'operation', lower(tg_op)
      ),
      'calendar-changed',
      new_topic,
      true
    );
  end if;

  return null;
end;
$$;

revoke execute on function public.broadcast_calendar_change()
from public, anon, authenticated;

create trigger appointments_broadcast_calendar_change
after insert or update or delete on public.appointments
for each row execute function public.broadcast_calendar_change();

-- Realtime checks this policy when a staff member joins a private channel.
-- Keep the expression topic-based: authorization is evaluated before any
-- message row exists, so row-column checks such as extension/private deny
-- valid subscriptions. Only an active staff member past the temporary-password
-- gate with branch access may subscribe to that branch's invalidation topic.
create policy calendar_branch_read on realtime.messages
for select to authenticated
using (
  realtime.topic() ~ '^branch:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and public.has_branch_access(split_part(realtime.topic(), ':', 2)::uuid)
);
