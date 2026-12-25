import { isHolidayAnywhere } from "./holidays";
import { addDays, at, isWeekend, toDayKey } from "./time";
import type { ClockTime, DayKey, LocalIso } from "./types";

/** The moment the demo is set in: 7:42 PM, office closed, phone about to ring. */
export const DEMO_CLOCK: ClockTime = "19:42:00";

/** A day on which every shop goes to work. */
export function isWorkingDay(day: DayKey): boolean {
  return !isWeekend(day) && !isHolidayAnywhere(day);
}

/**
 * The day the demo is set on: today, or the last working day when opened on a weekend or a public
 * holiday. That keeps "missed on a job" and "after 6 PM" true no matter when a rep opens the link.
 */
export function getDemoDay(now: Date = new Date()): DayKey {
  let day = toDayKey(now);
  while (!isWorkingDay(day)) day = addDays(day, -1);
  return day;
}

export function getDemoNow(now: Date = new Date()): LocalIso {
  return at(getDemoDay(now), DEMO_CLOCK);
}
