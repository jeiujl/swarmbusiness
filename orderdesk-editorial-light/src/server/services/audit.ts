import { inSlices, type Db } from "@/server/db/client";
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
  | "organization"
  | "people"
  | "quote";

/** Who made a change, and through what. */
export interface AuditSource {
  organizationId: string;
  by: string;
  keyId?: string | null;
  requestId?: string | null;
}

export interface Change {
  /** "order.approved" */
  action: `${AuditTarget}.${string}`;
  targetId: string;
  /** What changed, in ids and numbers. Never the text of a message or an address. */
  detail?: Record<string, unknown>;
}

export async function recordChanges(tx: Db, source: AuditSource, changes: Change[]): Promise<void> {
  await inSlices(changes, 2000, (slice) =>
    tx.insert(auditLog).values(
      slice.map(({ action, targetId, detail = {} }) => ({
        ...source,
        action,
        targetType: action.slice(0, action.indexOf(".")),
        targetId,
        detail,
      })),
    ),
  );
}

export interface Auditor {
  audit: (action: Change["action"], targetId: string, detail?: Change["detail"]) => Promise<void>;
  /** Many at once, for calls that change a whole list. */
  auditEach: (changes: Change[]) => Promise<void>;
}

export const auditor = (tx: Db, source: AuditSource): Auditor => ({
  audit: (action, targetId, detail) => recordChanges(tx, source, [{ action, targetId, detail }]),
  auditEach: (changes) => recordChanges(tx, source, changes),
});
