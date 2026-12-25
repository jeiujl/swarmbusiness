import type { BillingCycle, HistoryEntry } from "@/lib/types";
import { calendarDays } from "./calendar";
import type { Facts } from "./facts";

/** 80% of a cycle. A charge that comes back sooner is not yet due. */
const DUE_AFTER_DAYS: Partial<Record<BillingCycle, number>> = { monthly: 24, annual: 292 };

/** Whether the period paid for last time is nearly over, so that paying the same vendor again is expected. */
export function isRenewal(entry: HistoryEntry, { request, company }: Facts): boolean {
  if (entry.request.vendorId !== request.vendorId || !DUE_AFTER_DAYS[request.billingCycle]) return false;
  const dueAfter = DUE_AFTER_DAYS[entry.request.billingCycle];
  const days = calendarDays(entry.request.submittedAt, request.submittedAt, company.timeZone);
  return dueAfter !== undefined && days >= dueAfter;
}

/** The most recent purchase of this item from this vendor. */
export function lastPaid({ history, request }: Facts): HistoryEntry | null {
  const isPaid = (entry: HistoryEntry) => entry.state === "purchased" && entry.request.vendorId === request.vendorId;
  return history.sameItem.findLast(isPaid) ?? null;
}
