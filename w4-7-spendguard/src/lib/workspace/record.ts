import { appendEvent, type AuditDraft } from "@/lib/audit";
import type { WorkspaceData } from "@/lib/types";

/** An audit event without what `record` fills in. */
export type Happening = Pick<AuditDraft, "kind" | "actor" | "summary"> & Partial<Omit<AuditDraft, "at">>;

const NOTHING_ELSE = {
  detail: null,
  requestId: null,
  vendorId: null,
  agentId: null,
  decision: null,
  confidence: null,
  usdCents: null,
};

/** Adds one event to the audit log, dated by the workspace clock. */
export function record(data: WorkspaceData, event: Happening): WorkspaceData {
  return { ...data, audit: [...data.audit, appendEvent(data.audit, { ...NOTHING_ELSE, ...event, at: data.clock })] };
}
