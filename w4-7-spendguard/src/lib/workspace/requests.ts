import { CATEGORY_LABEL } from "@/lib/data/categories";
import { evaluateRecorded } from "@/lib/engine";
import { extendIndex } from "@/lib/engine/recorded";
import type { Evaluation, PurchaseRequest, WorkspaceData } from "@/lib/types";
import { CommandError, find } from "./errors";
import { extend } from "./growth";
import { record } from "./record";
import { decided, rescored } from "./words";

/** Scores a new request against everything recorded so far, and records the decision. */
export function submit(data: WorkspaceData, request: PurchaseRequest): WorkspaceData {
  assertRecordable(data, request);
  const evaluation = evaluateRecorded(data, request, data.clock);
  const next: WorkspaceData = {
    ...data,
    requests: extend(data.requests, { [request.id]: request }),
    order: [...data.order, request.id],
    evaluations: extend(data.evaluations, { [request.id]: evaluation }),
  };
  extendIndex(data, next, request);
  return record(next, decided(next, evaluation));
}

/** Whether a person still has to decide a request. */
export function isWaiting(data: WorkspaceData, requestId: string): boolean {
  return data.evaluations[requestId].decision === "REVIEW" && !data.reviews[requestId];
}

/**
 * Scores the waiting requests that `concerns` picks once more, after a change to the policy or a vendor. Those that
 * end up with another decision or other reasons get an audit event that names the `cause`. Decided requests never change.
 */
export function rescoreWaiting(
  data: WorkspaceData,
  cause: string,
  concerns: (request: PurchaseRequest) => boolean = () => true,
): WorkspaceData {
  const fresh = data.order
    .filter((id) => isWaiting(data, id) && concerns(data.requests[id]))
    .map((id) => evaluateRecorded(data, data.requests[id], data.clock));
  if (fresh.length === 0) return data;

  const moved = fresh.filter((evaluation) => hasMoved(data.evaluations[evaluation.requestId], evaluation));
  const scores = Object.fromEntries(fresh.map((evaluation) => [evaluation.requestId, evaluation]));
  const next: WorkspaceData = { ...data, evaluations: extend(data.evaluations, scores) };
  return moved.reduce((current, evaluation) => record(current, rescored(current, evaluation, cause)), next);
}

function hasMoved(before: Evaluation, after: Evaluation): boolean {
  return before.decision !== after.decision || before.triggered.join() !== after.triggered.join();
}

/** Stops anything that could not be compared, converted or displayed later. */
function assertRecordable(data: WorkspaceData, request: PurchaseRequest): void {
  const insist = (holds: boolean, message: string) => {
    if (!holds) throw new CommandError("invalid", message);
  };
  insist(request.id.trim() !== "", "The request needs an id.");
  if (Object.hasOwn(data.requests, request.id)) {
    throw new CommandError("conflict", `${request.id} has already been submitted.`);
  }
  find(data.agents, request.agentId, "agent");
  find(data.vendors, request.vendorId, "vendor");
  insist(Number.isSafeInteger(request.amountCents) && request.amountCents > 0, "Enter an amount above zero, in whole cents.");
  insist(Object.hasOwn(data.company.fxToUsd, request.currency), `There is no exchange rate for ${request.currency}.`);
  insist(Object.hasOwn(CATEGORY_LABEL, request.category), `"${request.category}" is not a category SpendGuard knows.`);
  insist(request.item.trim() !== "", "Say what is being bought.");
  insist(request.itemKey.trim() !== "", "The request needs an item key, so it can be compared with earlier purchases.");
  for (const id of [...request.linkedRequestIds, ...(request.renewalOf === null ? [] : [request.renewalOf])]) {
    if (!Object.hasOwn(data.requests, id)) {
      throw new CommandError("not_found", `The request refers to ${id}, which does not exist.`);
    }
  }
}
