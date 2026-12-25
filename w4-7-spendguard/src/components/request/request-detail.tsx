"use client";

/**
 * Everything SpendGuard knows about one request: the verdict, the twelve
 * checks, the evidence, and the reviewer's actions. Used by the drawer and by
 * the review queue. The stream and detail agent replaces this placeholder and
 * keeps the props.
 */
export interface RequestDetailProps {
  requestId: string;
  /** "drawer" is about 600px wide. "pane" fills the queue's right side. */
  layout: "drawer" | "pane";
  /** Called after a reviewer approves or denies, so the queue can advance. */
  onDecided?: (requestId: string) => void;
}

export function RequestDetail({ requestId }: RequestDetailProps) {
  return <p>{requestId}</p>;
}
