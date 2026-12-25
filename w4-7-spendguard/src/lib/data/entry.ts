import type { BillingCycle, CategoryId, Cents, Currency } from "@/lib/types";

/** What a person decided about a request that went to review. */
export interface VerdictEntry {
  verdict: "approve" | "deny";
  /** Reviewer id from the fixed cast. */
  by: string;
  /** Company wall-clock time: "2026-12-14 10:12". */
  at: string;
  note: string;
}

/** What is bought, by whom and why. History and scripted arrivals share it. */
export interface PurchaseEntry {
  /** Stable name that other entries, scenarios and tests use. Request ids are assigned in arrival order. */
  key: string;
  agent: string;
  vendor: string;
  category: CategoryId;
  item: string;
  itemKey: string;
  /** In `currency`. The last two digits are cents: 4_800_00 is $4,800.00. */
  amountCents: Cents;
  /** Defaults to USD. */
  currency?: Currency;
  cycle: BillingCycle;
  justification: string;
  /** Keys of earlier purchases the agent cited. */
  cites?: readonly string[];
  /** Key of the purchase this one renews. */
  renews?: string;
}

/** A purchase from before the demo opens. */
export interface LedgerEntry extends PurchaseEntry {
  /** Company wall-clock time the agent submitted it. */
  at: string;
  /** Verdicts in the order they were given. Two when the purchase needed a second approver. */
  verdicts?: readonly VerdictEntry[];
}

/** A scripted request that arrives while the demo runs. */
export interface IncomingEntry extends PurchaseEntry {
  /** Minutes since the previous arrival. */
  minutes: number;
  /** Arrives at this wall-clock time instead ("21:47"), for the purchase made after hours. */
  localTime?: string;
}
