import { describe, expect, it } from 'vitest';
import {
  calendarTopic,
  parseCalendarSignal,
  parseCalendarTopic
} from '#lib/features/calendar/calendar-signal.ts';
import { canAccessCalendarBranch } from '#lib/server/calendar-events.ts';

const branchId = 'd0000000-0000-4000-8000-000000000001';
const otherBranchId = 'd0000000-0000-4000-8000-000000000002';

describe('calendar signal contract', () => {
  it('round-trips a branch topic', () => {
    const topic = calendarTopic(branchId);

    expect(topic).toBe(`branch:${branchId}`);
    expect(parseCalendarTopic(topic)).toBe(branchId);
  });

  it('rejects malformed topics', () => {
    expect(parseCalendarTopic('branch:not-a-uuid')).toBeNull();
    expect(parseCalendarTopic(`other:${branchId}`)).toBeNull();
    expect(parseCalendarTopic('')).toBeNull();
  });

  it('parses a valid invalidation signal', () => {
    expect(
      parseCalendarSignal({
        branchId,
        date: '2026-12-07',
        operation: 'update',
        id: 'ignored-message-id'
      })
    ).toEqual({
      branchId,
      date: '2026-12-07',
      operation: 'update'
    });
  });

  it('rejects signals with missing or invalid fields', () => {
    expect(parseCalendarSignal(null)).toBeNull();
    expect(parseCalendarSignal([])).toBeNull();
    expect(parseCalendarSignal({ date: '2026-12-07', operation: 'insert' })).toBeNull();
    expect(parseCalendarSignal({ branchId, date: '2026-02-30', operation: 'insert' })).toBeNull();
    expect(parseCalendarSignal({ branchId, date: '2026-12-07', operation: 'archive' })).toBeNull();
    expect(parseCalendarSignal({ branchId: 'nope', date: '2026-12-07', operation: 'insert' })).toBe(
      null
    );
  });

  it('keeps patient details out of the parsed signal', () => {
    const signal = parseCalendarSignal({
      branchId,
      date: '2026-12-07',
      operation: 'delete',
      patientName: 'Should not surface',
      patientPhone: '+639000000000'
    });

    expect(signal).toEqual({
      branchId,
      date: '2026-12-07',
      operation: 'delete'
    });
  });
});

describe('calendar branch access', () => {
  it('lets the owner open any valid branch', () => {
    expect(canAccessCalendarBranch(branchId, true, [])).toBe(true);
    expect(canAccessCalendarBranch(otherBranchId, true, [branchId])).toBe(true);
  });

  it('limits staff to assigned branches', () => {
    expect(canAccessCalendarBranch(branchId, false, [branchId])).toBe(true);
    expect(canAccessCalendarBranch(otherBranchId, false, [branchId])).toBe(false);
    expect(canAccessCalendarBranch(branchId, false, [])).toBe(false);
  });

  it('rejects malformed branch identifiers', () => {
    expect(canAccessCalendarBranch('not-a-uuid', true, [])).toBe(false);
    expect(canAccessCalendarBranch('', false, [branchId])).toBe(false);
  });
});
