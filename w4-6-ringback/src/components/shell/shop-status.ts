import { closedSince, isAfterHours } from "@/lib/hours";
import { dayOf, formatClock, formatDay, formatTime, weekday } from "@/lib/time";
import type { LocalIso, WeekHours } from "@/lib/types";

export interface ShopStatus {
  open: boolean;
  /** "Closed since 6:00 PM", "Closed since Tue 6:00 PM" or "Open until 6:00 PM". */
  text: string;
}

/** What the lamp beside the shop's name says at a given moment. */
export function describeShopStatus(now: LocalIso, hours: WeekHours): ShopStatus {
  if (!isAfterHours(now, hours)) {
    const today = hours[weekday(dayOf(now))];
    return { open: true, text: today ? `Open until ${formatClock(today.to)}` : "Open" };
  }
  const since = closedSince(now, hours);
  if (since === null) return { open: false, text: "Closed all week" };
  // Overnight and on weekends "since 6:00 PM" alone would sound like a time still to come.
  const day = dayOf(since) === dayOf(now) ? "" : `${formatDay(since).slice(0, 3)} `;
  return { open: false, text: `Closed since ${day}${formatTime(since)}` };
}
