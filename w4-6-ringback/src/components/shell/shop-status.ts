import { closedSince, hoursOn, isAfterHours } from "@/lib/hours";
import { dayOf, formatClock, formatDay, formatTime } from "@/lib/time";
import type { LocalIso, OpeningTimes } from "@/lib/types";

export interface ShopStatus {
  open: boolean;
  /** "Closed since 6:00 PM", "Closed since Tue 6:00 PM" or "Open until 6:00 PM". */
  text: string;
}

/** What the lamp beside the shop's name says at a given moment. */
export function describeShopStatus(now: LocalIso, opening: OpeningTimes): ShopStatus {
  if (!isAfterHours(now, opening)) {
    const today = hoursOn(now, opening);
    return { open: true, text: today ? `Open until ${formatClock(today.to)}` : "Open" };
  }
  const since = closedSince(now, opening);
  if (since === null) return { open: false, text: "Closed all week" };
  // Overnight and on weekends "since 6:00 PM" alone would sound like a time still to come.
  const day = dayOf(since) === dayOf(now) ? "" : `${formatDay(since).slice(0, 3)} `;
  return { open: false, text: `Closed since ${day}${formatTime(since)}` };
}
