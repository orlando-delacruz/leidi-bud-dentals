import { describe, expect, it } from 'vitest';
import { buildDashboard, type DashboardVisit } from '../../src/lib/server/dashboard.ts';

// Wednesday 23 December 2026, 12:00 in Manila.
const now = new Date('2026-12-23T12:00:00+08:00');
const branch = { id: 'a', name: 'A', timeZone: 'Asia/Manila', cleanupMinutes: 10 };
const visit = (
  date: string,
  time: string,
  status = 'confirmed',
  extra: Partial<DashboardVisit> = {}
): DashboardVisit => ({
  id: `${date}-${time}-${status}`,
  branch_id: 'a',
  status,
  source: 'guest',
  starts_at: new Date(`${date}T${time}+08:00`).toISOString(),
  ends_at: new Date(Date.parse(`${date}T${time}+08:00`) + 40 * 60_000).toISOString(),
  patient_name: 'Test Patient',
  service: 'Cleaning',
  ...extra
});

describe('buildDashboard', () => {
  const board = buildDashboard(
    [branch],
    [
      visit('2026-12-23', '13:00', 'pending'),
      visit('2026-12-23', '14:00', 'cancelled'),
      visit('2026-12-25', '11:00'),
      visit('2026-12-28', '11:00', 'pending'),
      visit('2026-12-16', '11:00', 'confirmed', { source: 'staff', service: 'Filling' })
    ],
    [{ branch_id: 'a', weekday: 3, open_local: '10:30', close_local: '17:00' }],
    [{ branch_id: 'a', local_date: '2026-12-25' }],
    now,
    new Map([['a', 30]])
  );

  it('counts requests, weeks and visits on closed dates', () => {
    expect(board.requests.map((item) => item.date)).toEqual(['2026-12-23', '2026-12-28']);
    expect(board.requestsToday).toBe(1);
    expect(board.bookedThisWeek).toBe(2);
    expect(board.bookedLastWeek).toBe(1);
    expect(board.closedVisits).toBe(1);
    expect(board.sources).toEqual({ online: 0, staff: 1 });
    expect(board.daily.find((day) => day.date === '2026-12-16')?.counts).toEqual([
      { branchId: 'a', count: 1 }
    ]);
  });

  it('leaves past and cancelled time out of today', () => {
    expect(board.todayBranches[0]?.visits).toBe(1);
    // Free from now until the 13:00 visit, then after its cleanup.
    expect(board.openTimes.map((span) => span.startsAt)).toEqual([
      new Date('2026-12-23T12:00:00+08:00').toISOString(),
      new Date('2026-12-23T13:40:00+08:00').toISOString()
    ]);
  });
});
