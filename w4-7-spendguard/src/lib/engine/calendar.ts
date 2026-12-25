import { DAY, localParts } from "@/lib/time";
import type { Iso } from "@/lib/types";

/**
 * Days between two dates on the company's calendar, whatever the time of day. A purchase on Dec 14 is 3 days before
 * one on Dec 17, so what a rule counts is what a reader counts from the dates it prints.
 */
export function calendarDays(earlier: Iso, later: Iso, timeZone: string): number {
  return Math.round((midnight(later, timeZone) - midnight(earlier, timeZone)) / DAY);
}

function midnight(iso: Iso, timeZone: string): number {
  const { year, month, day } = localParts(iso, timeZone);
  return Date.UTC(year, month - 1, day);
}
