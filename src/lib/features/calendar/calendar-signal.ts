const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const CALENDAR_REALTIME_EVENT = 'calendar-changed';
export const CALENDAR_TOPIC_PREFIX = 'branch:';

export type CalendarSignalOperation = 'insert' | 'update' | 'delete';

export interface CalendarSignal {
  branchId: string;
  date: string;
  operation: CalendarSignalOperation;
}

export function calendarTopic(branchId: string): string {
  return `${CALENDAR_TOPIC_PREFIX}${branchId}`;
}

export function parseCalendarTopic(topic: string): string | null {
  if (!topic.startsWith(CALENDAR_TOPIC_PREFIX)) return null;

  const branchId = topic.slice(CALENDAR_TOPIC_PREFIX.length);
  return UUID.test(branchId) ? branchId : null;
}

export function parseCalendarSignal(payload: unknown): CalendarSignal | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;

  const record = payload as Record<string, unknown>;
  const branchId = record.branchId;
  const date = record.date;
  const operation = record.operation;

  if (typeof branchId !== 'string' || !UUID.test(branchId)) return null;
  if (typeof date !== 'string' || !isValidIsoDate(date)) return null;
  if (operation !== 'insert' && operation !== 'update' && operation !== 'delete') return null;

  return { branchId, date, operation };
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;

  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
