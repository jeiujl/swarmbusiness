import { and, asc, eq, sql } from "drizzle-orm";
import { quoteStatus } from "@/lib/quotes";
import type { Quote } from "@/lib/types";
import type { Db } from "@/server/db/client";
import { erpDeliveries } from "@/server/db/schema";
import type { Desk } from "@/server/services/desk";

/**
 * What is on record about a quote's way into the ERP, and how it is said.
 *
 * Two rules hold everywhere. Nothing is sent once a quote is lost or replaced.
 * And the record never says that the ERP has nothing unless the ERP said so
 * itself, or there was no connection to send anything over.
 */

export type DeliveryRow = typeof erpDeliveries.$inferSelect;

export const deliveryKey = ({ organizationId, id }: Pick<DeliveryRow, "organizationId" | "id">) =>
  and(eq(erpDeliveries.organizationId, organizationId), eq(erpDeliveries.id, id));

/** Why a revision has no business in the ERP any more, as the end of a sentence. Null while it has. */
export function whyNotToRelease(quote: Quote, revision: number): string | null {
  if (quote.revision > revision) return `revision ${quote.revision} replaced it`;
  // Before any quote expires, so only what happened to it counts.
  return quoteStatus(quote, new Date(0)) === "lost" ? "the quote was marked as lost" : null;
}

/** A try that was taken up, and has not ended yet as far as anybody here knows. */
const isOpen = ({ status, lastError }: DeliveryRow) => status === "pending" && lastError === null;

export const isRunning = (row: DeliveryRow, now: Date) => isOpen(row) && row.nextAttemptAt! > now;

/** Whether the ERP may have the order without anybody here knowing. */
const isUnknown = (row: DeliveryRow) => row.status !== "delivered" && (row.unsettled || isOpen(row));

type Tried = Pick<DeliveryRow, "quoteId" | "sent" | "unsettled" | "lastStatus" | "lastError">;

const times = (count: number) => (count === 1 ? "once" : count === 2 ? "twice" : `${count} times`);

/** The last thing the ERP said, as the second half of a sentence. */
function heard({ sent, lastStatus, lastError }: Tried): string {
  if (lastError) return `${sent > 1 ? "the last time " : ""}${lastError.replace(/^The/, "the").replace(/\.$/, "")}`;
  return lastStatus === null
    ? "we have no answer from the ERP on record"
    : `the last answer we have from the ERP is ${lastStatus}`;
}

const lookThere = (quoteId: string) => `We do not know whether it has it. Look for order ${quoteId} there.`;

/** What the record says once nothing more is sent by itself: because of why, or because the tries came to an end. */
export function lastWord(row: Tried, why: string | null): string {
  if (row.unsettled) return `Sent ${times(row.sent)}, and ${heard(row)}. ${lookThere(row.quoteId)}`;
  if (!why) return row.lastError ?? "";
  if (row.sent === 0) return `Not sent, because ${why}.`;
  return `Tried ${times(row.sent)}, and ${heard(row)}. Not tried again, because ${why}.`;
}

/** What the record says when the ERP took an order that had no business there any more by then. */
export function tookTooLate({ revision }: Pick<DeliveryRow, "revision">, reference: string | null, quote: Quote): string | null {
  const why = whyNotToRelease(quote, revision);
  if (!why) return null;
  const change = quote.revision > revision ? "Take it back or change it there." : "Take it back there.";
  return `The ERP has revision ${revision}${reference ? ` as ${reference}` : ""}. ${why[0].toUpperCase()}${why.slice(1)}. ${change}`;
}

/** What to tell a person about a delivery whose end nobody knows. */
function warning(row: DeliveryRow, now: Date): string {
  if (isRunning(row, now)) {
    return `Sent ${times(row.sent)}, and the ERP has not answered yet. ${lookThere(row.quoteId)}`;
  }
  return row.status === "failed" ? row.lastError! : lastWord({ ...row, unsettled: true }, null);
}

/**
 * A server from before the count of what was sent writes rows without it, for as long
 * as it still runs beside a new one. It sent something with each try, and did not note
 * that 408 and 5xx leave open whether the ERP has the order.
 */
function counted(row: DeliveryRow): DeliveryRow {
  if (row.sent >= row.attempts) return row;
  const { status, lastStatus } = row;
  const isOpenEnd = status !== "delivered" && lastStatus !== null && (lastStatus === 408 || lastStatus >= 500);
  return { ...row, sent: row.attempts, unsettled: row.unsettled || isOpenEnd };
}

/** The same in the database, for a delivery that is taken up again. */
const { sent, attempts, lastStatus } = erpDeliveries;
export const sentSoFar = sql`greatest(${sent}, ${attempts})`;
export const hasOpenEnd = sql`(${sent} < ${attempts} and coalesce(${lastStatus} = 408 or ${lastStatus} >= 500, false))`;

export async function deliveriesOf(db: Db, organizationId: string, quoteId: string): Promise<DeliveryRow[]> {
  const rows = await db
    .select()
    .from(erpDeliveries)
    .where(and(eq(erpDeliveries.organizationId, organizationId), eq(erpDeliveries.quoteId, quoteId)))
    .orderBy(asc(erpDeliveries.revision));
  return rows.map(counted);
}

/** One sentence for each revision that should not be in the ERP, and is or may be there all the same. */
export const warningsOf = (rows: DeliveryRow[], quote: Quote, now: Date): string[] =>
  rows.flatMap((row) => {
    if (row.status === "delivered") return row.lastError ?? [];
    return isUnknown(row) && whyNotToRelease(quote, row.revision) ? warning(row, now) : [];
  });

/** Puts on record that the ERP may have an order, in the words people get to read. */
export const noteUnknown = (audit: Desk["audit"], { quoteId, id, revision }: DeliveryRow, note: string) =>
  audit("quote.delivery-unknown", quoteId, { deliveryId: id, revision, note });

/**
 * Ends every delivery that has no business in the ERP any more. A try that is
 * running cannot be called back. erp.ts ends that one when its answer is in.
 */
export async function stopDeliveries(
  { db: tx, now, audit }: Pick<Desk, "db" | "now" | "audit">,
  organizationId: string,
  quote: Quote,
): Promise<void> {
  for (const row of await deliveriesOf(tx, organizationId, quote.id)) {
    const why = whyNotToRelease(quote, row.revision);
    if (!why || row.status === "delivered") continue;
    if (isUnknown(row)) await noteUnknown(audit, row, warning(row, now));
    if (row.status === "failed" || isRunning(row, now)) continue;
    const unsettled = isUnknown(row);
    await tx
      .update(erpDeliveries)
      .set({ status: "failed", nextAttemptAt: null, unsettled, lastError: lastWord({ ...row, unsettled }, why) })
      .where(deliveryKey(row));
  }
}
