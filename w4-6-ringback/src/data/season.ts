import type { DayKey, LocalIso } from "@/lib/types";

/**
 * Calgary runs furnaces from October to April and air conditioners from May to September. An HVAC
 * shop's emergency follows the calendar, so its demo data does too.
 */
export function isCoolingSeason(value: DayKey | LocalIso): boolean {
  const month = Number(value.slice(5, 7));
  return month >= 5 && month <= 9;
}
