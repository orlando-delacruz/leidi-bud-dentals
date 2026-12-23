import { addDays } from '#lib/features/calendar/dates.ts';

/** First day of the month that holds `date`, moved by `offset` months. */
export function monthStart(date: string, offset = 0): string {
  const [year, month] = date.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
}

/** The month as Monday-first grid cells; null fills the days outside it. */
export function monthCells(date: string): Array<string | null> {
  const first = monthStart(date);
  const next = monthStart(date, 1);
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const cells: Array<string | null> = Array.from({ length: lead }, () => null);

  for (let day = first; day < next; day = addDays(day, 1)) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);

  return cells;
}
