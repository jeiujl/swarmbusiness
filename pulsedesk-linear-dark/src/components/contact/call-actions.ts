import { undoable } from "@/components/lead";
import { usePulse } from "@/lib/store";
import type { Lead } from "@/lib/types";

export type CallOutcome = "talked" | "voicemail" | "no_answer";

const LOGGED = { talked: "answered", voicemail: "voicemail", no_answer: "missed" } as const;

/**
 * Writes a call into the history and returns the way back. Once a person has talked to
 * them the AI steps back and follow-ups stop, the same as after a text by hand.
 */
export function logCall(
  lead: Lead,
  outcome: CallOutcome,
  { startedAt, note }: { startedAt: number; note: string },
): () => void {
  return undoable(lead.id, () => {
    const { appendEvent, updateLead } = usePulse.getState();
    const now = Date.now();
    const talked = outcome === "talked";
    const said = outcome === "voicemail" ? ["Left a voicemail.", note] : [note];
    appendEvent(lead.id, {
      kind: "call",
      at: now,
      direction: "out",
      outcome: LOGGED[outcome],
      durationSec: talked ? Math.max(1, Math.round((now - startedAt) / 1000)) : undefined,
      note: said.filter(Boolean).join(" ") || undefined,
    });
    const isFirstReply = lead.firstResponseMs === null && outcome !== "no_answer";
    updateLead(lead.id, {
      ...(talked && {
        aiPaused: true,
        needsHuman: undefined,
        sequence: lead.sequence?.status === "active" ? { ...lead.sequence, status: "replied" } : lead.sequence,
      }),
      ...(isFirstReply && { firstResponseMs: startedAt - lead.createdAt, answeredBy: "human" }),
    });
  });
}
