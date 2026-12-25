import type { DayKey, LocalIso } from "@/lib/types";

/** Where air conditioners run longest, and where they run a month longer than in the rest. */
const HOT = ["AZ", "FL", "HI", "LA", "TX"];
const WARM = ["AL", "AR", "CA", "GA", "MS", "NC", "NM", "NV", "OK", "SC", "TN"];

/**
 * Calgary runs furnaces from October to April and air conditioners from May to September. An HVAC
 * shop's emergency follows the calendar, so its demo data does too. Further south the summer is longer.
 */
export function isCoolingSeason(value: DayKey | LocalIso, region: string): boolean {
  const month = Number(value.slice(5, 7));
  const earlier = HOT.includes(region) ? 2 : WARM.includes(region) ? 1 : 0;
  return month >= 5 - earlier && month <= 9 + earlier;
}
