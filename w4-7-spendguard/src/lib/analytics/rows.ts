import { localParts } from "@/lib/time";
import type { Cents, Evaluation, Outcome, PurchaseRequest, Review, WorkspaceData } from "@/lib/types";
import { memoized } from "./memo";

/** The words for each outcome, the same on every screen and in every export. */
export const OUTCOME_LABEL: Record<Outcome, string> = {
  "auto-approved": "Approved by the rules",
  "approved-by-reviewer": "Approved by a person",
  waiting: "Waiting for review",
  "auto-denied": "Denied by the rules",
  "denied-by-reviewer": "Denied by a person",
};

/** The order outcomes are listed in: spent, undecided, stopped. */
export const OUTCOMES: readonly Outcome[] = [
  "auto-approved",
  "approved-by-reviewer",
  "waiting",
  "auto-denied",
  "denied-by-reviewer",
];

/** One request with everything the totals need, worked out once. */
export interface LedgerRow {
  request: PurchaseRequest;
  evaluation: Evaluation;
  review: Review | null;
  outcome: Outcome;
  usdCents: Cents;
  /** "2026-12-17", in company time. Spend counts in the month and on the day it was submitted. */
  dayKey: string;
  monthKey: string;
}

/** Narrows totals to a month, an agent or a vendor. An empty filter covers everything. */
export interface LedgerFilter {
  monthKey?: string;
  agentId?: string;
  vendorId?: string;
}

/** Where a request ended up. A person's verdict wins over the recorded decision. */
export function outcomeOf(data: WorkspaceData, requestId: string): Outcome {
  const review = data.reviews[requestId];
  if (review) return review.verdict === "APPROVED" ? "approved-by-reviewer" : "denied-by-reviewer";
  const evaluation = data.evaluations[requestId];
  if (!evaluation) throw new Error(`No request ${requestId} in this workspace`);
  if (evaluation.decision === "APPROVE") return "auto-approved";
  return evaluation.decision === "DENY" ? "auto-denied" : "waiting";
}

/** True when the money counts as spent. */
export function isCommitted(outcome: Outcome): boolean {
  return outcome === "auto-approved" || outcome === "approved-by-reviewer";
}

/** Every request in arrival order, oldest first. */
export const ledgerRows = memoized((data: WorkspaceData): readonly LedgerRow[] =>
  data.order.map((id) => {
    const request = data.requests[id];
    const evaluation = data.evaluations[id];
    const { dayKey, monthKey } = localParts(request.submittedAt, data.company.timeZone);
    return {
      request,
      evaluation,
      review: data.reviews[id] ?? null,
      outcome: outcomeOf(data, id),
      usdCents: evaluation.usdCents,
      dayKey,
      monthKey,
    };
  }),
);

/** The rows a filter keeps, in arrival order. */
export const filterRows = memoized((data: WorkspaceData, filter: LedgerFilter = {}): readonly LedgerRow[] =>
  ledgerRows(data).filter(
    (row) =>
      (filter.monthKey === undefined || row.monthKey === filter.monthKey) &&
      (filter.agentId === undefined || row.request.agentId === filter.agentId) &&
      (filter.vendorId === undefined || row.request.vendorId === filter.vendorId),
  ),
);

/** Months that have requests, newest first. */
export const monthKeys = memoized((data: WorkspaceData): readonly string[] =>
  [...new Set(ledgerRows(data).map((row) => row.monthKey))].sort().reverse(),
);

/** The month the demo clock is in. */
export function currentMonthKey(data: WorkspaceData): string {
  return localParts(data.clock, data.company.timeZone).monthKey;
}

/** The day the demo clock is on. */
export function currentDayKey(data: WorkspaceData): string {
  return localParts(data.clock, data.company.timeZone).dayKey;
}
