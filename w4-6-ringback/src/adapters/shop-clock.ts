import type { LocalIso } from "@/lib/types";
import type { Instant } from "./types";

/**
 * What the clock on the shop's wall said at a moment a provider reports in UTC. The server's own zone
 * plays no part, so a call missed at 7:42 PM in Toronto is never logged as 12:42 AM.
 *
 * `timeZone` is an IANA name, "America/Toronto". Never work with fixed offsets instead: Alberta and
 * British Columbia stopped changing their clocks in 2026.
 */
export function toShopClock(instant: Instant, timeZone: string): LocalIso {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}`;
}
