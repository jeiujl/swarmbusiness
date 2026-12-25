import type { Db } from "@/server/db/client";
import { auditLog } from "@/server/db/schema";

/**
 * The record of who changed what. Written in the same transaction as the change,
 * so there is never one without the other.
 */

export type AuditTarget =
  | "account"
  | "document"
  | "exception"
  | "item"
  | "key"
  | "margin-rules"
  | "order"
  | "people"
  | "quote";

export interface AuditEntry {
  organizationId: string;
  /** "order.approved" */
  action: `${AuditTarget}.${string}`;
  targetId: string;
  by: string;
  keyId?: string | null;
  requestId?: string | null;
  /** What changed, in ids and numbers. Never the text of a message or an address. */
  detail?: Record<string, unknown>;
}

export async function recordChange(
  tx: Db,
  { organizationId, action, targetId, by, keyId, requestId, detail = {} }: AuditEntry,
): Promise<void> {
  await tx.insert(auditLog).values({
    organizationId,
    action,
    targetType: action.slice(0, action.indexOf(".")),
    targetId,
    by,
    keyId,
    requestId,
    detail,
  });
}
