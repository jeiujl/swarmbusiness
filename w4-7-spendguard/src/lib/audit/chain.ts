import type { AuditEvent } from "@/lib/types";
import { sha256Hex } from "./sha256";

/** What the first event links back to. */
export const GENESIS_HASH = "0".repeat(64);

export type AuditDraft = Omit<AuditEvent, "seq" | "prevHash" | "hash">;

export type ChainStatus = { ok: true; checked: number } | { ok: false; checked: number; brokenAt: number; reason: string };

/** The next event for a log, numbered and linked to the last one. The caller adds it to the log. */
export function appendEvent(log: readonly AuditEvent[], draft: AuditDraft): AuditEvent {
  const last = log.at(-1);
  const linked = { ...draft, seq: (last?.seq ?? 0) + 1, prevHash: last?.hash ?? GENESIS_HASH };
  return { ...linked, hash: hashOf(linked) };
}

/**
 * Recomputes every hash and every link from the beginning. `checked` counts the events that held up, and `brokenAt`
 * is the number the first bad event should have.
 */
export function verifyChain(log: readonly AuditEvent[]): ChainStatus {
  let prevHash = GENESIS_HASH;
  for (const [index, event] of log.entries()) {
    const reason = findFault(event, index + 1, prevHash);
    if (reason) return { ok: false, checked: index, brokenAt: index + 1, reason };
    prevHash = event.hash;
  }
  return { ok: true, checked: log.length };
}

function findFault(event: AuditEvent, expectedSeq: number, prevHash: string): string | null {
  if (event.seq !== expectedSeq) {
    return `Event ${expectedSeq} is missing or out of order: event ${event.seq} is in its place.`;
  }
  if (event.hash !== hashOf(event)) {
    return `Event ${expectedSeq} was changed after it was recorded: its contents no longer match its hash.`;
  }
  if (event.prevHash !== prevHash) {
    return `Event ${expectedSeq} does not link to the event before it: one of the two was replaced.`;
  }
  return null;
}

/** Hashes every field except the hash itself, spelled out so that the order can never drift. */
function hashOf(event: Omit<AuditEvent, "hash">): string {
  return sha256Hex(
    JSON.stringify({
      seq: event.seq,
      at: event.at,
      kind: event.kind,
      actor: { type: event.actor.type, name: event.actor.name, title: event.actor.title },
      summary: event.summary,
      detail: event.detail,
      requestId: event.requestId,
      vendorId: event.vendorId,
      agentId: event.agentId,
      decision: event.decision,
      confidence: event.confidence,
      usdCents: event.usdCents,
      prevHash: event.prevHash,
    }),
  );
}
