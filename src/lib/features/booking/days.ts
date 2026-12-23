import { addDays } from './dates.ts';

export interface BookingDay {
  date: string;
  closed: boolean;
}

/** Today through 60 days ahead, marking weekdays the branch never opens. */
export function bookingDays(
  today: string,
  openWeekdays: number[],
  openDates: string[] = []
): BookingDay[] {
  return Array.from({ length: 61 }, (_, offset) => {
    const date = addDays(today, offset);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
    return { date, closed: !openWeekdays.includes(weekday) && !openDates.includes(date) };
  });
}
