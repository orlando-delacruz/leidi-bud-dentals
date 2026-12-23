import { describe, expect, it } from 'vitest';
import { formatHours, formatPrice, groupHours } from '#lib/features/clinic/format.ts';

describe('formatPrice', () => {
  it('shows one price, a range, or asks the clinic', () => {
    expect(formatPrice(800, 800, 'en')).toBe('₱800');
    expect(formatPrice(40000, 50000, 'en')).toBe('₱40,000 – ₱50,000');
    expect(formatPrice(null, null, 'en')).toBe('Ask clinic');
    expect(formatPrice(null, null, 'tl')).toBe('Itanong');
  });
});

describe('formatHours', () => {
  it('groups days that share a time, starting from Sunday', () => {
    const open = (weekday: number) => ({ weekday, open: '10:30:00', close: '17:00:00' });

    expect(formatHours([open(2), open(7)], 'en')).toEqual(['Sunday, Tuesday, 10:30 AM – 5:00 PM']);
    expect(formatHours([], 'en')).toEqual([]);
  });
});

describe('groupHours', () => {
  it('keeps days with different times apart', () => {
    const at = (weekday: number, close: string) => ({ weekday, open: '10:30:00', close });

    expect(groupHours([at(1, '17:00:00'), at(2, '12:00:00'), at(3, '17:00:00')], 'en')).toEqual([
      { days: 'Monday, Wednesday', time: '10:30 AM – 5:00 PM' },
      { days: 'Tuesday', time: '10:30 AM – 12:00 PM' }
    ]);
  });
});
