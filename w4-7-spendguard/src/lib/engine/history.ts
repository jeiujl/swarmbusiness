import { localParts } from "@/lib/time";
import type { HistoryEntry, PurchaseRequest } from "@/lib/types";

/** The part of the history that bears on one request. Every list runs oldest first. */
export interface RelevantHistory {
  /** From the same vendor, whatever the item and whoever asked. */
  sameVendor: HistoryEntry[];
  /** The same item, whoever sold it. */
  sameItem: HistoryEntry[];
  /** By the same agent in the same calendar month, company time. */
  sameMonth: HistoryEntry[];
}

/** Picks the relevant entries out of a plain history. The workspace has an index for this: see `recorded.ts`. */
export function relevantTo(request: PurchaseRequest, history: readonly HistoryEntry[], timeZone: string): RelevantHistory {
  const { monthKey } = localParts(request.submittedAt, timeZone);
  return {
    sameVendor: history.filter((entry) => entry.request.vendorId === request.vendorId),
    sameItem: history.filter((entry) => entry.request.itemKey === request.itemKey),
    sameMonth: history.filter(
      (entry) =>
        entry.request.agentId === request.agentId && localParts(entry.request.submittedAt, timeZone).monthKey === monthKey,
    ),
  };
}

export const isPurchased = (entry: HistoryEntry): boolean => entry.state === "purchased";
/** Bought, or about to be if a person agrees. */
export const isLive = (entry: HistoryEntry): boolean => entry.state !== "denied";
