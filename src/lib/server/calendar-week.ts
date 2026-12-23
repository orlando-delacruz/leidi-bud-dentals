import type { SupabaseClient } from '@supabase/supabase-js';
import { addLocalDays, localDateInZone, localDateTimeToUtc } from './calendar.ts';

export interface WeekBranch {
  id: string;
  name: string;
  timeZone: string;
  cleanupMinutes: number;
}

export interface Span {
  startsAt: string;
  endsAt: string;
}

export interface WeekDay {
  date: string;
  /** The branch that sees patients this day, or null when none does. */
  branchId: string | null;
  closed: boolean;
  /** Waiting and confirmed visits at that branch. */
  count: number;
}

export interface WeekData {
  days: WeekDay[];
  /** Free time on the chosen day, long enough for the shortest service. */
  openTimes: Span[];
  closed: boolean;
}

/** A weekly window has `weekday`; a one-day window has `local_date`. */
export interface HourRow {
  branch_id: string;
  weekday?: number;
  local_date?: string;
  open_local: string;
  close_local: string;
}

export interface VisitRow {
  branch_id: string;
  status: string;
  starts_at: string;
  ends_at: string;
}

/** 1 for Monday to 7 for Sunday. */
export const isoWeekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

/** A date's one-day windows replace its whole weekly schedule. */
export function windowsOn(hours: HourRow[], branchId: string, date: string): HourRow[] {
  const own = hours.filter((row) => row.branch_id === branchId);
  const oneDay = own.filter((row) => row.local_date === date);
  return oneDay.length > 0 ? oneDay : own.filter((row) => row.weekday === isoWeekday(date));
}

/** The Monday to Sunday dates of the week that holds `date`. */
export function weekDates(date: string): string[] {
  const monday = addLocalDays(date, 1 - isoWeekday(date));
  return Array.from({ length: 7 }, (_, day) => addLocalDays(monday, day));
}

/** Parts of the open windows that no booked span covers and that are long enough. */
export function freeSpans(windows: Span[], booked: Span[], minMinutes: number): Span[] {
  const taken = booked
    .map((span) => [Date.parse(span.startsAt), Date.parse(span.endsAt)] as const)
    .sort((a, b) => a[0] - b[0]);
  const free: Span[] = [];
  const add = (from: number, to: number) => {
    if (to - from >= minMinutes * 60_000) {
      free.push({ startsAt: new Date(from).toISOString(), endsAt: new Date(to).toISOString() });
    }
  };

  for (const window of windows) {
    let cursor = Date.parse(window.startsAt);
    const end = Date.parse(window.endsAt);

    for (const [from, to] of taken) {
      if (to <= cursor || from >= end) continue;
      add(cursor, from);
      cursor = to;
    }

    add(cursor, end);
  }

  return free.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

const holds = (visit: VisitRow) => visit.status === 'pending' || visit.status === 'confirmed';

/** Picks each day's branch and counts its visits. `preferred` wins when it works that day. */
export function buildWeek(
  dates: string[],
  branches: WeekBranch[],
  preferred: string,
  hours: HourRow[],
  visits: VisitRow[],
  closures: Array<{ branch_id: string; local_date: string }>
): WeekDay[] {
  const zones = new Map(branches.map((branch) => [branch.id, branch.timeZone]));
  const onDate = (visit: VisitRow, date: string) =>
    localDateInZone(new Date(visit.starts_at), zones.get(visit.branch_id) ?? 'Asia/Manila') ===
    date;

  return dates.map((date) => {
    const works = (id: string) =>
      windowsOn(hours, id, date).length > 0 ||
      visits.some((visit) => visit.branch_id === id && holds(visit) && onDate(visit, date));
    const branchId = works(preferred)
      ? preferred
      : (branches.find((branch) => works(branch.id))?.id ?? null);

    return {
      date,
      branchId,
      closed: closures.some((row) => row.branch_id === branchId && row.local_date === date),
      count: visits.filter(
        (visit) => visit.branch_id === branchId && holds(visit) && onDate(visit, date)
      ).length
    };
  });
}

export async function loadCalendarWeek(
  supabase: SupabaseClient,
  branches: WeekBranch[],
  branch: WeekBranch,
  date: string,
  minServiceMinutes: number | null,
  now = new Date()
): Promise<WeekData> {
  const dates = weekDates(date);
  const ids = branches.map((item) => item.id);
  const start = localDateTimeToUtc(dates[0]!, '00:00', branch.timeZone)!;
  const end = localDateTimeToUtc(addLocalDays(dates[6]!, 1), '00:00', branch.timeZone)!;

  const [hoursResult, oneDayResult, visitsResult, closuresResult] = await Promise.all([
    supabase
      .from('branch_hours')
      .select('branch_id, weekday, open_local, close_local')
      .in('branch_id', ids),
    supabase
      .from('branch_date_hours')
      .select('branch_id, local_date, open_local, close_local')
      .in('branch_id', ids)
      .gte('local_date', dates[0]!)
      .lte('local_date', dates[6]!),
    supabase
      .from('appointments')
      .select('branch_id, status, starts_at, ends_at')
      .in('branch_id', ids)
      .in('status', ['pending', 'confirmed'])
      .gte('starts_at', start)
      .lt('starts_at', end),
    supabase
      .from('closures')
      .select('branch_id, local_date')
      .in('branch_id', ids)
      .gte('local_date', dates[0]!)
      .lte('local_date', dates[6]!)
  ]);

  const hours = [...(hoursResult.data ?? []), ...(oneDayResult.data ?? [])] as HourRow[];
  const visits = (visitsResult.data ?? []) as VisitRow[];
  const closures = (closuresResult.data ?? []) as Array<{ branch_id: string; local_date: string }>;

  const closed = closures.some((row) => row.branch_id === branch.id && row.local_date === date);
  const failed =
    hoursResult.error || oneDayResult.error || visitsResult.error || closuresResult.error;
  let openTimes: Span[] = [];

  if (
    !failed &&
    !closed &&
    minServiceMinutes !== null &&
    date >= localDateInZone(now, branch.timeZone)
  ) {
    const windows = windowsOn(hours, branch.id, date).map((row) => ({
      startsAt: localDateTimeToUtc(date, row.open_local, branch.timeZone)!,
      endsAt: localDateTimeToUtc(date, row.close_local, branch.timeZone)!
    }));
    // Time already past today is not open any more.
    const booked = visits
      .filter((visit) => visit.branch_id === branch.id)
      .map((visit) => ({ startsAt: visit.starts_at, endsAt: visit.ends_at }))
      .concat({ startsAt: new Date(0).toISOString(), endsAt: now.toISOString() });

    openTimes = freeSpans(windows, booked, minServiceMinutes + branch.cleanupMinutes);
  }

  return {
    days: buildWeek(dates, branches, branch.id, hours, visits, closures),
    openTimes,
    closed
  };
}
