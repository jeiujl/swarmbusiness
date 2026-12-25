import type { CaseEvent, Cents, Evaluation, WorkspaceData } from "@/lib/types";
import { memoized } from "./memo";
import { ledgerRows, type LedgerRow } from "./rows";

/** A request that needs a person. */
export interface WaitingItem extends LedgerRow {
  /** Amount x risk / 100: roughly how much money is at stake. */
  exposureCents: Cents;
  /** Set when one person has approved it and it still needs a second. */
  firstApproval: CaseEvent | null;
}

export function exposureCents(evaluation: Pick<Evaluation, "usdCents" | "risk">): Cents {
  return Math.round((evaluation.usdCents * evaluation.risk) / 100);
}

/** Everything still waiting for a person, highest exposure first, then oldest first. */
export const waitingList = memoized((data: WorkspaceData): readonly WaitingItem[] =>
  ledgerRows(data)
    .filter((row) => row.outcome === "waiting")
    .map((row) => ({
      ...row,
      exposureCents: exposureCents(row.evaluation),
      firstApproval: data.caseEvents[row.request.id]?.find((event) => event.kind === "first-approval") ?? null,
    }))
    .sort((a, b) => b.exposureCents - a.exposureCents || a.request.submittedAt.localeCompare(b.request.submittedAt)),
);
