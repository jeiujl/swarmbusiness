import type { CaseEvent, Person, Review, WorkspaceData } from "@/lib/types";
import type { CommandOf } from "./commands";
import { CommandError, find, requireNote } from "./errors";
import { findReviewer } from "./people";
import { record } from "./record";
import { isWaiting } from "./requests";
import { firstApproval, reviewed } from "./words";

type ReviewCommand = CommandOf<"approve" | "deny">;

/** Approves a waiting purchase. A large one stays waiting until a second person approves it too. */
export function approve(data: WorkspaceData, command: ReviewCommand): WorkspaceData {
  const { requestId } = command;
  const reviewer = findReviewer(data, command.reviewerId);
  assertWaiting(data, requestId);
  if (!needsTwoApprovals(data, requestId)) return close(data, command, "APPROVED", reviewer);

  const first = data.caseEvents[requestId]?.find((event) => event.kind === "first-approval");
  if (!first) return holdForSecondApprover(data, command, reviewer);
  if (first.by.name === reviewer.name) {
    throw new CommandError("same_reviewer", "You gave the first approval. Someone else has to approve this purchase as well.");
  }
  return close(data, command, "APPROVED", reviewer, true);
}

/** Denies a waiting purchase. One person is enough, and it is final. */
export function deny(data: WorkspaceData, command: ReviewCommand): WorkspaceData {
  const reviewer = findReviewer(data, command.reviewerId);
  assertWaiting(data, command.requestId);
  return close(data, command, "DENIED", reviewer);
}

function needsTwoApprovals(data: WorkspaceData, requestId: string): boolean {
  const { secondApproverAboveCents } = data.policy.approvals;
  return secondApproverAboveCents !== null && data.evaluations[requestId].usdCents > secondApproverAboveCents;
}

function holdForSecondApprover(data: WorkspaceData, command: ReviewCommand, reviewer: Person): WorkspaceData {
  const { requestId } = command;
  const text = noteOf(command);
  const steps = data.caseEvents[requestId] ?? [];
  const step: CaseEvent = {
    id: `${requestId}-${steps.length + 1}`,
    requestId,
    kind: "first-approval",
    by: { type: "person", name: reviewer.name, title: reviewer.title },
    at: data.clock,
    text,
  };
  const next: WorkspaceData = { ...data, caseEvents: { ...data.caseEvents, [requestId]: [...steps, step] } };
  return record(next, firstApproval(next, requestId, reviewer, text));
}

function close(
  data: WorkspaceData,
  command: ReviewCommand,
  verdict: Review["verdict"],
  reviewer: Person,
  isSecondApproval = false,
): WorkspaceData {
  const { requestId } = command;
  const review: Review = { requestId, verdict, reviewer, note: noteOf(command), at: data.clock };
  const next: WorkspaceData = { ...data, reviews: { ...data.reviews, [requestId]: review } };
  return record(next, reviewed(next, review, isSecondApproval));
}

/** Everything in review is an exception, and an exception needs a reason on record. */
const noteOf = ({ type, note }: ReviewCommand): string =>
  requireNote(note, `Add a note saying why you ${type} this purchase.`);

function assertWaiting(data: WorkspaceData, requestId: string): void {
  find(data.requests, requestId, "request");
  if (isWaiting(data, requestId)) return;
  const review = data.reviews[requestId];
  const isApproved = review ? review.verdict === "APPROVED" : data.evaluations[requestId].decision === "APPROVE";
  const did = isApproved ? "approved" : "denied";
  throw new CommandError(
    "not_waiting",
    review
      ? `${review.reviewer.name} already ${did} ${requestId}.`
      : `${requestId} is not waiting for review. The rules ${did} it.`,
  );
}
