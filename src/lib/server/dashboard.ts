import type { SupabaseClient } from '@supabase/supabase-js';
import { addLocalDays, localDateInZone, localDateTimeToUtc } from './calendar.ts';
import {
  buildWeek,
  freeSpans,
  weekDates,
  windowsOn,
  type HourRow,
  type Span,
  type WeekBranch,
  type WeekDay
} from './calendar-week.ts';

export interface DashboardVisit {
  id: string;
  branch_id: string;
  status: string;
  source: string;
  starts_at: string;
  ends_at: string;
  patient_name: string;
  service: string;
}

export interface Closure {
  branch_id: string;
  local_date: string;
}

export interface TodayBranch {
  id: string;
  name: string;
  closed: boolean;
  opens: string | null;
  closesAt: string | null;
  visits: number;
  items: Array<{ at: string; visit: DashboardVisit | null; gap: Span | null }>;
}

export interface Dashboard {
  today: string;
  branches: Array<{ id: string; name: string; timeZone: string }>;
  todayBranches: TodayBranch[];
  requests: Array<DashboardVisit & { date: string }>;
  requestsToday: number;
  bookedThisWeek: number;
  bookedLastWeek: number;
  closedVisits: number;
  nextClosure: Closure | null;
  openTimes: Span[];
  week: WeekDay[];
  daily: Array<{ date: string; counts: Array<{ branchId: string; count: number }> }>;
  services: Array<{ name: string; count: number }>;
  sources: { online: number; staff: number };
}

const holds = (visit: DashboardVisit) => visit.status === 'pending' || visit.status === 'confirmed';

/** Turns the visible rows into the numbers on the Dashboard. */
export function buildDashboard(
  branches: WeekBranch[],
  visits: DashboardVisit[],
  hours: HourRow[],
  closures: Closure[],
  now: Date,
  minMinutes: Map<string, number>
): Dashboard {
  const zones = new Map(branches.map((branch) => [branch.id, branch.timeZone]));
  const zone = (id: string) => zones.get(id) ?? 'Asia/Manila';
  const today = localDateInZone(now, branches[0]?.timeZone ?? 'Asia/Manila');
  const dateOf = (visit: DashboardVisit) =>
    localDateInZone(new Date(visit.starts_at), zone(visit.branch_id));
  const booked = visits.filter(holds);
  const between = (from: string, to: string) =>
    booked.filter((visit) => dateOf(visit) >= from && dateOf(visit) <= to);
  const isClosed = (branchId: string, date: string) =>
    closures.some((row) => row.branch_id === branchId && row.local_date === date);

  const openTimes: Span[] = [];
  const todayBranches = branches.flatMap((branch): TodayBranch[] => {
    const windows = windowsOn(hours, branch.id, today)
      .map((row) => ({
        startsAt: localDateTimeToUtc(today, row.open_local, branch.timeZone)!,
        endsAt: localDateTimeToUtc(today, row.close_local, branch.timeZone)!
      }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const own = booked.filter((visit) => visit.branch_id === branch.id && dateOf(visit) === today);
    if (windows.length === 0 && own.length === 0) return [];

    const closed = isClosed(branch.id, today);
    const shortest = minMinutes.get(branch.id);
    const gaps =
      closed || shortest === undefined
        ? []
        : freeSpans(
            windows,
            own
              .map((visit) => ({ startsAt: visit.starts_at, endsAt: visit.ends_at }))
              .concat({ startsAt: new Date(0).toISOString(), endsAt: now.toISOString() }),
            shortest + branch.cleanupMinutes
          );
    openTimes.push(...gaps);

    return [
      {
        id: branch.id,
        name: branch.name,
        closed,
        opens: windows[0]?.startsAt ?? null,
        closesAt: windows.at(-1)?.endsAt ?? null,
        visits: own.length,
        items: [
          ...own.map((visit) => ({ at: visit.starts_at, visit, gap: null })),
          ...gaps.map((gap) => ({ at: gap.startsAt, visit: null, gap }))
        ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
      }
    ];
  });

  const requests = visits
    .filter((visit) => visit.status === 'pending' && Date.parse(visit.starts_at) >= +now)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .map((visit) => ({ ...visit, date: dateOf(visit) }));

  const thisWeek = weekDates(today);
  const lastWeek = weekDates(addLocalDays(today, -7));
  const upcomingClosures = closures
    .filter((row) => row.local_date >= today)
    .sort((a, b) => a.local_date.localeCompare(b.local_date));
  const recent = between(addLocalDays(today, -14), addLocalDays(today, -1));

  const counts = new Map<string, number>();
  for (const visit of between(addLocalDays(today, -29), today)) {
    counts.set(visit.service, (counts.get(visit.service) ?? 0) + 1);
  }

  return {
    today,
    branches: branches.map(({ id, name, timeZone }) => ({ id, name, timeZone })),
    todayBranches,
    requests,
    requestsToday: requests.filter((visit) => visit.date === today).length,
    bookedThisWeek: between(thisWeek[0]!, thisWeek[6]!).length,
    bookedLastWeek: between(lastWeek[0]!, lastWeek[6]!).length,
    closedVisits: booked.filter(
      (visit) => dateOf(visit) >= today && isClosed(visit.branch_id, dateOf(visit))
    ).length,
    nextClosure: upcomingClosures[0] ?? null,
    openTimes,
    week: buildWeek(thisWeek, branches, branches[0]?.id ?? '', hours, visits, closures),
    daily: Array.from({ length: 14 }, (_, index) => {
      const date = addLocalDays(today, index - 14);
      return {
        date,
        counts: branches.flatMap((branch) => {
          const count = recent.filter(
            (visit) => visit.branch_id === branch.id && dateOf(visit) === date
          ).length;
          return count > 0 ? [{ branchId: branch.id, count }] : [];
        })
      };
    }),
    services: [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 5),
    sources: {
      online: recent.filter((visit) => visit.source === 'guest').length,
      staff: recent.filter((visit) => visit.source !== 'guest').length
    }
  };
}

/**
 * Reads only the branches the signed-in person may see. Row-level security
 * enforces the same limit in the database.
 */
export async function loadDashboard(
  supabase: SupabaseClient,
  access: { isOwner: boolean; branchIds: string[] },
  now = new Date()
): Promise<Dashboard | null> {
  if (!access.isOwner && access.branchIds.length === 0) {
    return buildDashboard([], [], [], [], now, new Map());
  }

  let branchQuery = supabase
    .from('branches')
    .select('id, name, time_zone, cleanup_minutes')
    .eq('active', true)
    .order('sort_order')
    .order('name');
  if (!access.isOwner) branchQuery = branchQuery.in('id', access.branchIds);
  const branchResult = await branchQuery;
  if (branchResult.error) return null;

  const branches: WeekBranch[] = (branchResult.data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    timeZone: row.time_zone as string,
    cleanupMinutes: row.cleanup_minutes as number
  }));
  if (branches.length === 0) return buildDashboard([], [], [], [], now, new Map());

  const ids = branches.map((branch) => branch.id);
  const today = localDateInZone(now, branches[0]!.timeZone);
  const midnight = (days: number) =>
    localDateTimeToUtc(addLocalDays(today, days), '00:00', branches[0]!.timeZone)!;
  // shortcut: two windows keep each read under the API's 1000 row cap for one
  // dentist; page through the rows if a second chair is ever added.
  const window = (from: number, to: number) =>
    supabase
      .from('appointments')
      .select('id, branch_id, status, source, starts_at, ends_at, patient_name, services(name_en)')
      .in('branch_id', ids)
      .gte('starts_at', midnight(from))
      .lt('starts_at', midnight(to))
      .order('starts_at');

  const [past, coming, hoursResult, oneDayResult, closuresResult, offeringsResult] =
    await Promise.all([
      window(-30, 0),
      window(0, 62),
      supabase
        .from('branch_hours')
        .select('branch_id, weekday, open_local, close_local')
        .in('branch_id', ids),
      supabase
        .from('branch_date_hours')
        .select('branch_id, local_date, open_local, close_local')
        .in('branch_id', ids)
        .gte('local_date', addLocalDays(today, -30)),
      supabase
        .from('closures')
        .select('branch_id, local_date')
        .in('branch_id', ids)
        .gte('local_date', addLocalDays(today, -30)),
      supabase.from('branch_services').select('branch_id, duration_minutes').in('branch_id', ids)
    ]);

  if (
    past.error ||
    coming.error ||
    hoursResult.error ||
    oneDayResult.error ||
    closuresResult.error
  ) {
    return null;
  }

  const visits: DashboardVisit[] = [...(past.data ?? []), ...(coming.data ?? [])].map((row) => {
    const service = (Array.isArray(row.services) ? row.services[0] : row.services) as
      { name_en: string } | null | undefined;

    return {
      id: row.id as string,
      branch_id: row.branch_id as string,
      status: row.status as string,
      source: row.source as string,
      starts_at: row.starts_at as string,
      ends_at: row.ends_at as string,
      patient_name: row.patient_name as string,
      service: service?.name_en ?? 'Service'
    };
  });

  const minMinutes = new Map<string, number>();
  for (const row of offeringsResult.data ?? []) {
    const id = row.branch_id as string;
    minMinutes.set(id, Math.min(minMinutes.get(id) ?? Infinity, row.duration_minutes as number));
  }

  return buildDashboard(
    branches,
    visits,
    [...(hoursResult.data ?? []), ...(oneDayResult.data ?? [])] as HourRow[],
    (closuresResult.data ?? []) as Closure[],
    now,
    minMinutes
  );
}
