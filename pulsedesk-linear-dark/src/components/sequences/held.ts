import { isHoliday } from "@/lib/data/calendar";
import { startOfDay } from "@/lib/format";

/** Shorter than this is only the clock ticking between two renders. */
const SLACK = 60_000;

/**
 * Why a step goes out on another day than its wait says, in words that follow the time.
 * One that only waits for the morning needs no reason: the hours are stated above it.
 */
export function heldBecause(due: number, sent: number): string | null {
  if (sent - due < SLACK) return null;
  let sawWeekend = false;
  for (const day = new Date(startOfDay(due)); day.getTime() < startOfDay(sent); ) {
    if (isHoliday(day)) return "held for the holiday";
    if (day.getDay() === 0 || day.getDay() === 6) sawWeekend = true;
    day.setDate(day.getDate() + 1);
  }
  if (sawWeekend) return "held over the weekend";
  const isSameHours = startOfDay(due) === startOfDay(sent) && new Date(due).getHours() >= 10;
  return isSameHours ? "spaced out from the one before" : null;
}
