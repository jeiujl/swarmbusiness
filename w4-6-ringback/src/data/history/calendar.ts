import { holidayOn } from "@/lib/holidays";
import { opensOn } from "@/lib/hours";
import { addDays, isWeekend, weekday } from "@/lib/time";
import type { DayKey, OpeningTimes } from "@/lib/types";

type Weekdays = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
type MoreWeekdays = 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;
type Weekends = 0 | 1 | 2 | 3;

/**
 * A day of a planned month, counted back from its end. W0 is the last weekday the office was open, W1
 * the one before it, W20 the oldest. Sat0 and Sun0 are the latest weekend. "First" is the oldest day.
 *
 * "First" is a weekday, a weekend or a holiday depending on the day the demo is opened, so only calls
 * that mean the same thing on all of them belong there: evenings.
 */
export type DayRef = `W${Weekdays | MoreWeekdays}` | `Sat${Weekends}` | `Sun${Weekends}` | "First";

/** When a call is planned for. */
export interface PlannedDay {
  on: DayRef;
  /**
   * Came in on a public holiday if the month has one: 1 is the latest, 2 the one before it. The phone
   * does not stop on Christmas Day, and a Sunday caller can just as well be a holiday one.
   */
  holiday?: 1 | 2 | 3;
}

/** Days in one planned month, both ends included. */
export const MONTH_DAYS = 30;

/** How far up an old weekday moves when holidays leave the month short of them: a week and a half. */
const MOVE_UP = 7;

/** The days of a month that calls can be planned for, each kind newest first. */
interface MonthDays {
  weekdays: DayKey[];
  saturdays: DayKey[];
  sundays: DayKey[];
  /** On a weekday. One on a weekend changes nothing for an office that is closed anyway. */
  holidays: DayKey[];
  first: DayKey;
}

export function daysOfMonth(last: DayKey, opening: OpeningTimes): MonthDays {
  const days = Array.from({ length: MONTH_DAYS }, (_, back) => addDays(last, -back));
  const isOff = (day: DayKey) => holidayOn(day, opening.holidays) !== null;
  const saturdays = days.filter((day) => weekday(day) === 6);
  return {
    weekdays: days.filter((day) => !isWeekend(day) && !isOff(day)),
    // Where the office works Saturdays, one that is a holiday is not like the others.
    saturdays: opensOn(opening.hours[6]) ? saturdays.filter((day) => !isOff(day)) : saturdays,
    sundays: days.filter((day) => weekday(day) === 0),
    holidays: days.filter((day) => !isWeekend(day) && isOff(day)),
    first: addDays(last, 1 - MONTH_DAYS),
  };
}

/**
 * Where a planned call lands. Every month has at least 17 open weekdays, two ordinary Saturdays and four
 * Sundays, whatever day it ends on. A call planned for a day that the month does not have goes on one
 * that it does have, so it always stays in its month and the counts never change.
 */
export function resolveDay({ on, holiday }: PlannedDay, month: MonthDays): DayKey {
  const off = holiday && month.holidays[holiday - 1];
  if (off) return off;
  if (on === "First") return month.first;

  const back = Number(on.replace(/\D/g, ""));
  const { weekdays, saturdays, sundays } = month;
  const day = on.startsWith("Sat")
    ? (saturdays[back] ?? saturdays.at(-1))
    : on.startsWith("Sun")
      ? sundays[back]
      : (weekdays[back] ?? weekdays[back - MOVE_UP]);
  if (!day) throw new Error(`There is no ${on} in the month that starts on ${month.first}.`);
  return day;
}
