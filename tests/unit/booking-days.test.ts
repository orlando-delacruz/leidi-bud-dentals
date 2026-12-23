import { describe, expect, it } from 'vitest';
import { bookingDays } from '#lib/features/booking/days.ts';

describe('bookingDays', () => {
  it('covers today to 60 days ahead and closes days the branch never opens', () => {
    // 2027-01-03 is a Sunday.
    const days = bookingDays('2027-01-03', [1, 7]);

    expect(days).toHaveLength(61);
    expect(days.slice(0, 3)).toEqual([
      { date: '2027-01-03', closed: false },
      { date: '2027-01-04', closed: false },
      { date: '2027-01-05', closed: true }
    ]);
  });
});
