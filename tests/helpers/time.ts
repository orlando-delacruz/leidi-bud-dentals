export function todayInManila(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());

  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';

  return `${value('year')}-${value('month')}-${value('day')}`;
}

export function addDays(localDate: string, days: number): string {
  const date = new Date(`${localDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function localSlot(localDate: string, hour = 9, minute = 0): string {
  const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+08:00`;
  return new Date(`${localDate}T${time}`).toISOString();
}

export function nextWeekday(localDate: string, weekday: number): string {
  const date = new Date(`${localDate}T00:00:00Z`);
  const target = weekday % 7;
  const delta = (target - date.getUTCDay() + 7) % 7;

  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}
