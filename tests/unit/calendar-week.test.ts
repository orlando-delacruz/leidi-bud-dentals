import { describe, expect, it } from 'vitest';
import { buildWeek, freeSpans, weekDates } from '../../src/lib/server/calendar-week.ts';

const at = (time: string, date = '2026-12-23') => new Date(`${date}T${time}+08:00`).toISOString();
const span = (from: string, to: string) => ({ startsAt: at(from), endsAt: at(to) });

describe('weekDates', () => {
  it('runs Monday to Sunday, also from a Sunday', () => {
    expect(weekDates('2026-12-23')[0]).toBe('2026-12-21');
    expect(weekDates('2026-12-27')).toEqual(weekDates('2026-12-21'));
    expect(weekDates('2026-12-27')[6]).toBe('2026-12-27');
  });
});

describe('freeSpans', () => {
  const day = [span('10:30', '17:00')];

  it('returns the gaps around bookings that are long enough', () => {
    const booked = [span('11:15', '12:00'), span('10:30', '11:15'), span('12:30', '16:45')];

    // 16:45 to 17:00 is too short for a 30 minute visit and its cleanup.
    expect(freeSpans(day, booked, 30)).toEqual([span('12:00', '12:30')]);
  });

  it('keeps a whole window free when nothing is booked', () => {
    expect(freeSpans(day, [], 40)).toEqual(day);
  });
});

describe('buildWeek', () => {
  const branches = [
    { id: 'a', name: 'A', timeZone: 'Asia/Manila', cleanupMinutes: 10 },
    { id: 'b', name: 'B', timeZone: 'Asia/Manila', cleanupMinutes: 10 }
  ];
  const hours = [
    { branch_id: 'a', weekday: 1, open_local: '10:30', close_local: '17:00' },
    { branch_id: 'b', weekday: 2, open_local: '10:30', close_local: '17:00' }
  ];
  const visit = (status: string) => ({
    branch_id: 'b',
    status,
    starts_at: at('11:00', '2026-12-22'),
    ends_at: at('11:40', '2026-12-22')
  });

  it('shows the branch that works each day, its visits and closures', () => {
    const week = buildWeek(
      weekDates('2026-12-21'),
      branches,
      'a',
      hours,
      [visit('confirmed'), visit('pending'), visit('cancelled')],
      [{ branch_id: 'a', local_date: '2026-12-21' }]
    );

    expect(week[0]).toEqual({ date: '2026-12-21', branchId: 'a', closed: true, count: 0 });
    expect(week[1]).toEqual({ date: '2026-12-22', branchId: 'b', closed: false, count: 2 });
    expect(week[2]).toMatchObject({ branchId: null, count: 0 });
  });
});
