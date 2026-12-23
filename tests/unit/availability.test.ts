import { describe, expect, it } from 'vitest';
import {
  isBookingDateWithinWindow,
  localDateForInstant,
  parseAvailabilityQuery
} from '#lib/server/scheduling.ts';

describe('isBookingDateWithinWindow', () => {
  it('allows today', () => {
    expect(isBookingDateWithinWindow('2026-12-03', '2026-12-03')).toBe(true);
  });

  it('allows the sixtieth day', () => {
    expect(isBookingDateWithinWindow('2027-02-01', '2026-12-03')).toBe(true);
  });

  it('rejects the sixty-first day', () => {
    expect(isBookingDateWithinWindow('2027-02-02', '2026-12-03')).toBe(false);
  });

  it('rejects a past date', () => {
    expect(isBookingDateWithinWindow('2026-12-02', '2026-12-03')).toBe(false);
  });

  it('rejects malformed or impossible dates', () => {
    expect(isBookingDateWithinWindow('2026-2-3', '2026-12-03')).toBe(false);
    expect(isBookingDateWithinWindow('2026-02-30', '2026-12-03')).toBe(false);
    expect(isBookingDateWithinWindow('not-a-date', '2026-12-03')).toBe(false);
  });

  it('respects a custom window', () => {
    expect(isBookingDateWithinWindow('2026-12-10', '2026-12-03', 7)).toBe(true);
    expect(isBookingDateWithinWindow('2026-12-11', '2026-12-03', 7)).toBe(false);
  });
});

describe('parseAvailabilityQuery', () => {
  it('accepts a complete query', () => {
    const result = parseAvailabilityQuery(
      new URLSearchParams({
        branch: 'd0000000-0000-4000-8000-000000000001',
        service: 'd0000000-0000-4000-8000-000000000002',
        date: '2027-01-04'
      })
    );

    expect(result).toEqual({
      ok: true,
      query: {
        branchId: 'd0000000-0000-4000-8000-000000000001',
        serviceId: 'd0000000-0000-4000-8000-000000000002',
        localDate: '2027-01-04'
      }
    });
  });

  it('reports missing and invalid fields', () => {
    const result = parseAvailabilityQuery(
      new URLSearchParams({ branch: 'not-a-uuid', date: '2027-02-30' })
    );

    expect(result).toEqual({
      ok: false,
      fields: { branch: 'invalid', service: 'required', date: 'invalid' }
    });
  });
});

describe('localDateForInstant', () => {
  it('uses the branch time zone across midnight', () => {
    expect(localDateForInstant('2026-12-03T16:30:00Z', 'Asia/Manila')).toBe('2026-12-04');
  });

  it('returns null for invalid instants or zones', () => {
    expect(localDateForInstant('not-an-instant', 'Asia/Manila')).toBeNull();
    expect(localDateForInstant('2026-12-03T00:00:00Z', 'Not/AZone')).toBeNull();
  });
});
