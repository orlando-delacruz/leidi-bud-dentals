import type { Locale } from '#lib/features/locale/locale.ts';

export interface OpenHours {
  /** 1 is Monday, 7 is Sunday. */
  weekday: number;
  open: string;
  close: string;
}

const intlLocale = (locale: Locale) => (locale === 'tl' ? 'fil-PH' : 'en-PH');

/** Price guide in whole pesos. No price means the clinic has to be asked. */
export function formatPrice(min: number | null, max: number | null, locale: Locale): string {
  if (min === null) return locale === 'tl' ? 'Itanong' : 'Ask clinic';
  const peso = (value: number) => '₱' + value.toLocaleString('en-PH');
  return max === null || max === min ? peso(min) : `${peso(min)} – ${peso(max)}`;
}

/** 5 January 2025 is a Sunday, so weekday 1 to 7 lands on Monday to Sunday. */
function dayName(weekday: number, locale: Locale, style: 'long' | 'short'): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { weekday: style, timeZone: 'UTC' }).format(
    new Date(Date.UTC(2025, 0, 5 + weekday))
  );
}

function clockTime(time: string): string {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  const half = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${half}`;
}

/** Days that share an opening time, for example "Monday, Friday" and "10:30 AM – 5:00 PM". */
export function groupHours(hours: OpenHours[], locale: Locale, style: 'long' | 'short' = 'long') {
  const byTime = new Map<string, number[]>();
  // The week is read from Sunday, as the clinic writes it.
  for (const entry of [...hours].sort((a, b) => (a.weekday % 7) - (b.weekday % 7))) {
    const time = `${clockTime(entry.open)} – ${clockTime(entry.close)}`;
    byTime.set(time, [...(byTime.get(time) ?? []), entry.weekday]);
  }

  return [...byTime].map(([time, days]) => ({
    days: days.map((day) => dayName(day, locale, style)).join(', '),
    time
  }));
}

/** The same groups, one line each. */
export function formatHours(hours: OpenHours[], locale: Locale): string[] {
  return groupHours(hours, locale).map(({ days, time }) => `${days}, ${time}`);
}
