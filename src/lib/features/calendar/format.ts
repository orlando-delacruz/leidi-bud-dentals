export function formatTime(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone }).format(
    new Date(instant)
  );
}

/** The 24-hour "HH:MM" the booking actions expect. */
export function localClock(instant: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone
  }).format(new Date(instant));
}

/** Formats a calendar date such as "2026-12-23" without shifting it between zones. */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

export const statusLabels: Record<string, string> = {
  pending: 'waiting',
  confirmed: 'confirmed',
  cancelled: 'cancelled',
  declined: 'declined',
  expired: 'expired'
};
