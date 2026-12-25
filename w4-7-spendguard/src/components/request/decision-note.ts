import type { LedgerRow } from "@/lib/analytics";
import type { WorkspaceData } from "@/lib/types";

/**
 * The line under a stamp. The stamp always says what the rules decided. Once a person has decided, this says who and
 * how, and until then it gives the main reason for the stamp.
 */
export function decisionNote(data: WorkspaceData, { request, review, evaluation }: LedgerRow): string {
  if (review) return `${review.verdict === "APPROVED" ? "Approved" : "Denied"} by ${review.reviewer.name}`;
  const first = data.caseEvents[request.id]?.find((event) => event.kind === "first-approval");
  return first ? `First approval by ${first.by.name}` : evaluation.headline;
}
