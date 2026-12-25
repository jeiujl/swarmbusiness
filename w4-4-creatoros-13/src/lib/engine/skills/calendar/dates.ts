/** Calendar maths on the date string, in UTC, so every machine gives the same days. */

const DAY = 86_400_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const FULL_WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;

/** Monday 4 January 2027. Only used when the date that came in isn't one. */
export const FALLBACK_START = "2027-01-04";

export interface PlannedDay {
  /** "2027-01-04" */
  date: string;
  /** "Mon" */
  weekday: string;
  /** From 1. */
  week: number;
  /** Which of that week's posts it is, from 0. The same place is the same weekday every week. */
  place: number;
}

/** Midnight UTC on that day, or null when there is no such day: "2027-02-30", "next monday". */
export function parseDay(text: string): number | null {
  const [, year = "", month = "", day = ""] = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?\s*$/.exec(text) ?? [];
  if (!year || Number(year) < 1970 || Number(year) > 2999) return null;
  const time = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const parsed = new Date(time);
  const isReal = parsed.getUTCMonth() === Number(month) - 1 && parsed.getUTCDate() === Number(day);
  return isReal ? time : null;
}

function format(time: number): string {
  const date = new Date(time);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`;
}

/** The same date so many days later. The text comes back as it was when it isn't a date. */
export function shiftDays(date: string, days: number): string {
  const time = parseDay(date);
  return time === null ? date : format(time + days * DAY);
}

const weekdayOf = (time: number) => new Date(time).getUTCDay();

/** Which weekdays suit so many posts, spread as evenly as a week allows. 0 is Sunday. */
const SPREAD: Record<number, readonly number[]> = {
  2: [2, 5],
  3: [1, 3, 5],
  4: [1, 2, 4, 6],
  5: [1, 2, 3, 4, 5],
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
};

/** Every week runs for seven days from the start date, so a plan that starts on a Thursday is still full weeks. */
export function planDays(start: number, weeks: number, perWeek: number): PlannedDay[] {
  const wanted = new Set(SPREAD[perWeek]);
  return Array.from({ length: weeks }, (_, week) => {
    const days = Array.from({ length: 7 }, (__, day) => start + (week * 7 + day) * DAY).filter((time) => wanted.has(weekdayOf(time)));
    return days.map((time, place) => ({ date: format(time), weekday: WEEKDAYS[weekdayOf(time)]!, week: week + 1, place }));
  }).flat();
}

/** "Mon 4 Jan 2027" */
export function sayShort(date: string): string {
  return sayDate(date).replace(/^(\w{3})\w* (\d+) (\w{3})\w*/, "$1 $2 $3");
}

/** "Monday 4 January 2027". The text comes back as it was when it isn't a date. */
export function sayDate(date: string): string {
  const time = parseDay(date);
  if (time === null) return date;
  const [year, month, day] = format(time).split("-").map(Number);
  return `${FULL_WEEKDAYS[weekdayOf(time)]} ${day} ${MONTHS[month! - 1]} ${year}`;
}
