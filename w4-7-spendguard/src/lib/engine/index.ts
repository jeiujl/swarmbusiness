import type { Evaluation, EvaluationContext, Iso, PurchaseRequest, WorkspaceData } from "@/lib/types";
import { explain } from "./explain";
import { gatherFacts } from "./facts";
import { relevantTo } from "./history";
import { judge } from "./judge";
import { type RecordedContext, recordedFacts } from "./recorded";

export { contextFor } from "./recorded";
export { simulate } from "./simulate";

export const ENGINE_NAME = "SpendGuard rules 1.0";

/**
 * Scores one purchase against the policy and the history. Pure and deterministic.
 * `at` is when the evaluation happened; it defaults to the moment the request was submitted.
 *
 * Ledger lines carry negative points: 100 plus their sum is `confidence`. Evidence always describes the most recent
 * match first, and the finding, the risk and the ledger all speak about that one.
 */
export function evaluate(request: PurchaseRequest, ctx: EvaluationContext, at: Iso = request.submittedAt): Evaluation {
  const { limitFacedCents }: RecordedContext = ctx;
  const history = relevantTo(request, ctx.history, ctx.company.timeZone);
  return explain(judge(gatherFacts(request, ctx, history, limitFacedCents), ctx.policy), at, ENGINE_NAME);
}

/** `evaluate(request, contextFor(data, request), at)` through the workspace's index, without building the whole history. */
export function evaluateRecorded(data: WorkspaceData, request: PurchaseRequest, at: Iso = request.submittedAt): Evaluation {
  return explain(judge(recordedFacts(data, request), data.policy), at, ENGINE_NAME);
}
