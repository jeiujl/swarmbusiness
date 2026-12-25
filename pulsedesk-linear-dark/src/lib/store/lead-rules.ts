/** What follows from what: how an event or a new stage changes the person it is about. */

import type { Lead, NewTimelineEvent, SequenceEnrollment, StageKey } from "@/lib/types";

/** True when somebody got back to them: a text that arrived, or a call that reached a phone. */
export function isReply(event: NewTimelineEvent): boolean {
  if (event.kind === "message") return event.direction === "out" && !event.failedReason;
  return event.kind === "call" && event.direction === "out" && event.outcome !== "missed";
}

/** The sequence they are in, unless it is running: then it stops for this reason. */
export function stopSequence(
  { sequence }: Lead,
  reason: Extract<SequenceEnrollment["status"], "paused" | "replied">,
): Lead["sequence"] {
  return sequence?.status === "active" ? { ...sequence, status: reason } : sequence;
}

export function afterEvent(lead: Lead, event: NewTimelineEvent): Lead {
  const next = { ...lead, lastActivityAt: Math.max(lead.lastActivityAt, event.at) };
  if (event.kind === "consent") {
    next.textConsent = event.to;
    if (event.to === "opted_out") next.sequence = stopSequence(lead, "replied");
  }
  if ((event.kind === "message" || event.kind === "call") && event.direction === "in") {
    next.sequence = stopSequence(lead, "replied");
    if (event.kind === "message") next.unread++;
  }
  if (lead.firstResponseMs === null && isReply(event)) {
    next.firstResponseMs = event.at - lead.createdAt;
    next.answeredBy = event.kind === "message" && event.author === "ai" ? "ai" : "human";
  }
  return next;
}

/** Nobody has to be waited for, or chased, once a lead is won or lost. */
export function inStage(lead: Lead, stage: StageKey): Lead {
  if (stage !== "won" && stage !== "lost") return { ...lead, stage };
  return { ...lead, stage, needsHuman: undefined, sequence: stopSequence(lead, "paused") };
}
