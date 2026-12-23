import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ScheduleSnapshot,
  SnapshotAppointment,
  SnapshotDay
} from '#lib/features/calendar/schedule-snapshot.ts';
import { addLocalDays, localDateTimeToUtc } from '#lib/server/calendar.ts';
import { isValidIsoDate, localDateForInstant } from '#lib/server/scheduling.ts';

export const MAX_SNAPSHOT_DAYS = 14;

export interface ScheduleSnapshotInput {
  branchId: string;
  from: string;
  to: string;
}

export function parseSnapshotRange(from: string, to: string): { from: string; to: string } | null {
  if (!isValidIsoDate(from) || !isValidIsoDate(to) || from > to) return null;

  let days = 0;
  let cursor = from;

  while (cursor <= to) {
    days += 1;
    if (days > MAX_SNAPSHOT_DAYS) return null;
    cursor = addLocalDays(cursor, 1);
  }

  return { from, to };
}

export async function loadScheduleSnapshot(
  supabase: SupabaseClient,
  input: ScheduleSnapshotInput
): Promise<ScheduleSnapshot | null> {
  const range = parseSnapshotRange(input.from, input.to);
  if (!range) return null;

  const branch = await supabase
    .from('branches')
    .select('id, name, time_zone')
    .eq('id', input.branchId)
    .maybeSingle();

  if (branch.error || !branch.data) return null;

  const timeZone = branch.data.time_zone as string;
  const start = localDateTimeToUtc(range.from, '00:00', timeZone);
  const end = localDateTimeToUtc(addLocalDays(range.to, 1), '00:00', timeZone);

  if (!start || !end) return null;

  const appointments = await supabase
    .from('appointments')
    .select('id, status, starts_at, ends_at')
    .eq('branch_id', input.branchId)
    .in('status', ['pending', 'confirmed'])
    .gte('starts_at', start)
    .lt('starts_at', end)
    .order('starts_at');

  if (appointments.error) return null;

  const days: SnapshotDay[] = [];
  let cursor = range.from;

  while (cursor <= range.to) {
    days.push({ date: cursor, appointments: [] });
    cursor = addLocalDays(cursor, 1);
  }

  const byDate = new Map(days.map((day) => [day.date, day]));

  for (const row of (appointments.data ?? []) as Array<{
    id: string;
    status: 'pending' | 'confirmed';
    starts_at: string;
    ends_at: string;
  }>) {
    const localDate = localDateForInstant(row.starts_at, timeZone);
    if (!localDate) continue;

    const day = byDate.get(localDate);
    if (!day) continue;

    const appointment: SnapshotAppointment = {
      id: row.id,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      status: row.status
    };

    day.appointments.push(appointment);
  }

  return {
    branch: {
      id: branch.data.id as string,
      name: branch.data.name as string,
      timeZone
    },
    from: range.from,
    to: range.to,
    generatedAt: new Date().toISOString(),
    days
  };
}
