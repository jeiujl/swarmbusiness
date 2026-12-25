import type { Cents } from "@/lib/types";
import type { LedgerEntry, PurchaseEntry, VerdictEntry } from "../entry";
import type { ReviewerId } from "../people";

export function approvedBy(by: ReviewerId, at: string, note: string): VerdictEntry {
  return { verdict: "approve", by, at, note };
}

export function deniedBy(by: ReviewerId, at: string, note: string): VerdictEntry {
  return { verdict: "deny", by, at, note };
}

/** One payment of a subscription. A new plan or price applies from this payment on; the reason only to this one. */
export interface RenewalPayment {
  at: string;
  item?: string;
  amountCents?: Cents;
  justification?: string;
  verdicts?: readonly VerdictEntry[];
}

/**
 * Every payment of a subscription, keyed by its date ("slack-2026-07-06"). Each one names the payment before it as
 * the purchase it renews. A bare string is a payment with nothing new to say.
 */
export function renewals(
  plan: Omit<PurchaseEntry, "cites" | "renews">,
  payments: readonly (string | RenewalPayment)[],
): LedgerEntry[] {
  let { item, amountCents } = plan;
  let previous: string | undefined;
  return payments.map((payment) => {
    const { at, verdicts, justification, ...change } = typeof payment === "string" ? { at: payment } : payment;
    item = change.item ?? item;
    amountCents = change.amountCents ?? amountCents;
    const key = `${plan.key}-${at.slice(0, 10)}`;
    const entry: LedgerEntry = {
      ...plan,
      key,
      at,
      item,
      amountCents,
      justification: justification ?? plan.justification,
      ...(previous && { renews: previous }),
      ...(verdicts && { verdicts }),
    };
    previous = key;
    return entry;
  });
}

/** A bill for what was used, or a top-up. Every one has its own amount and its own reason. */
export interface Bill extends Pick<LedgerEntry, "at" | "amountCents" | "justification" | "verdicts"> {
  item?: string;
}

/** Usage bills and top-ups from one vendor, keyed by date. They have no renewal date, so none renews another. */
export function bills(
  account: Omit<PurchaseEntry, "cites" | "renews" | "cycle" | "amountCents" | "justification">,
  charges: readonly Bill[],
): LedgerEntry[] {
  return charges.map((charge) => ({
    ...account,
    ...charge,
    key: `${account.key}-${charge.at.slice(0, 10)}`,
    cycle: "usage",
  }));
}

/** One-off orders by one agent. A prepaid year says so with `cycle`. */
export function orders(
  agent: string,
  list: readonly (Omit<LedgerEntry, "agent" | "cycle"> & Partial<Pick<LedgerEntry, "cycle">>)[],
): LedgerEntry[] {
  return list.map((order) => ({ agent, cycle: "one-time", ...order }));
}
