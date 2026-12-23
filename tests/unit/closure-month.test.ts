import { describe, expect, it } from 'vitest';
import { monthCells, monthStart } from '../../src/lib/features/closures/month.ts';

describe('closure month', () => {
  it('pads a Monday-first grid around the month', () => {
    // 1 December 2026 is a Tuesday.
    const cells = monthCells('2026-12-23');
    expect(cells.slice(0, 2)).toEqual([null, '2026-12-01']);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells.length % 7).toBe(0);
  });

  it('moves across the year end', () => {
    expect(monthStart('2026-12-23', 1)).toBe('2027-01-01');
    expect(monthStart('2026-01-31', -1)).toBe('2025-12-01');
  });
});
