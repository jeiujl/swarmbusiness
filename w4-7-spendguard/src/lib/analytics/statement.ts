import type { Decision, DecisionTotals, Outcome, WorkspaceData } from "@/lib/types";
import { memoized } from "./memo";
import { filterRows, isCommitted, type LedgerFilter } from "./rows";

/** A count of requests and what they add up to. */
export type Tally = DecisionTotals;

/**
 * The footed statement. The five outcomes add up exactly to `requested`, and
 * `committed + waiting + denied` adds up to it too.
 */
export interface Statement {
  byOutcome: Record<Outcome, Tally>;
  /** Approved by the rules or by a person. */
  committed: Tally;
  waiting: Tally;
  /** Denied by the rules or by a person. */
  denied: Tally;
  /** Everything agents asked to spend. */
  requested: Tally;
}

/** Totals for a month, an agent, a vendor, or any combination of them. */
export const statement = memoized((data: WorkspaceData, filter: LedgerFilter = {}): Statement => {
  const byOutcome: Record<Outcome, Tally> = {
    "auto-approved": empty(),
    "approved-by-reviewer": empty(),
    waiting: empty(),
    "auto-denied": empty(),
    "denied-by-reviewer": empty(),
  };
  const committed = empty();
  const denied = empty();
  const requested = empty();

  for (const row of filterRows(data, filter)) {
    add(byOutcome[row.outcome], row.usdCents);
    add(requested, row.usdCents);
    if (isCommitted(row.outcome)) add(committed, row.usdCents);
    else if (row.outcome !== "waiting") add(denied, row.usdCents);
  }
  return { byOutcome, committed, waiting: byOutcome.waiting, denied, requested };
});

/** How many requests the engine approved, held and denied, before anyone reviewed them. */
export const decisionMix = memoized((data: WorkspaceData, filter: LedgerFilter = {}): Record<Decision, Tally> => {
  const mix: Record<Decision, Tally> = { APPROVE: empty(), REVIEW: empty(), DENY: empty() };
  for (const row of filterRows(data, filter)) add(mix[row.evaluation.decision], row.usdCents);
  return mix;
});

function empty(): Tally {
  return { count: 0, usdCents: 0 };
}

function add(tally: Tally, usdCents: number): void {
  tally.count += 1;
  tally.usdCents += usdCents;
}
