import { describe, expect, it } from 'vitest';
import { bookingDays } from '../../src/lib/features/booking/days.ts';
import { windowsOn } from '../../src/lib/server/calendar-week.ts';

const hours = [
  { branch_id: 'a', weekday: 1, open_local: '09:00', close_local: '17:00' },
  { branch_id: 'a', local_date: '2027-01-04', open_local: '13:00', close_local: '14:00' }
];

describe('one-day hours', () => {
  it('replaces the weekly windows of that date only', () => {
    expect(windowsOn(hours, 'a', '2027-01-04').map((row) => row.open_local)).toEqual(['13:00']);
    expect(windowsOn(hours, 'a', '2027-01-11').map((row) => row.open_local)).toEqual(['09:00']);
  });

  it('lets patients pick a normally closed day that has one-day hours', () => {
    const days = bookingDays('2027-01-04', [1], ['2027-01-05']);

    expect(days.slice(0, 3).map((day) => day.closed)).toEqual([false, false, true]);
  });
});
