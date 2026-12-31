import { and, asc, eq, lte, or, sql } from "drizzle-orm";
import type { Quote } from "@/lib/types";
import { inTransaction, type Db } from "@/server/db/client";
import { erpDeliveries } from "@/server/db/schema";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { errorFields, log } from "@/server/log";
import { handOff, type Handoff } from "@/server/outbound/erp";
import { recordChanges } from "@/server/services/audit";
import type { Desk } from "@/server/services/desk";
import { checkCurrent } from "@/server/services/email";
import { addQuoteEvent, holdQuote, whyNotToRelease } from "@/server/services/quotes";

/**
 * Releasing quotes to the ERP. What is sent is written down first, so an order
 * is never lost between the two systems: whatever could not be handed over is
 * tried again by POST /cron/deliver, with the same body under the same id.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How long to wait after each try that got no answer. After the last one a person has to look. */
export const WAITS = [1 * MINUTE, 5 * MINUTE, 30 * MINUTE, 2 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR];

/** While a try is running, nobody else picks the delivery up. Well over the time a try can take. */
const LEASE = 2 * MINUTE;

export type DeliveryRow = typeof erpDeliveries.$inferSelect;

const keyOf = ({ organizationId, id }: Pick<DeliveryRow, "organizationId" | "id">) =>
  and(eq(erpDeliveries.organizationId, organizationId), eq(erpDeliveries.id, id));

/** Counts the try and takes the delivery for as long as it can last. */
const lease = (now: Date) => ({
  status: "pending" as const,
  attempts: sql`${erpDeliveries.attempts} + 1`,
  nextAttemptAt: new Date(now.getTime() + LEASE),
  lastError: null,
});

/** What came of a try, or why there was none. */
type Outcome = Handoff | { kind: "stopped"; status: null; error: string };

/** Asks the ERP, unless the quote has moved on or the tries are used up. */
async function outcomeOf(db: Db, row: DeliveryRow, requestId: string): Promise<Outcome> {
  const { organizationId, id, quoteId, revision, attempts, body } = row;
  // Tries that were cut short, by a restart for one, count as well.
  if (attempts > WAITS.length + 1) {
    return { kind: "stopped", status: null, error: `None of ${attempts - 1} tries came to an end.` };
  }
  const why = whyNotToRelease(await inTransaction(db, (tx) => holdQuote(tx, organizationId, quoteId)), revision);
  if (why) return { kind: "stopped", status: null, error: `Not sent, because ${why}.` };
  try {
    return await handOff({ id, event: "quote.released", body });
  } catch (error) {
    log("error", "erp-delivery", { requestId, organization: organizationId, delivery: id, ...errorFields(error) });
    return { kind: "later", status: null, error: "The call to the ERP failed on our side." };
  }
}

/** Makes one try, and writes down what came of it. The delivery has to be leased. */
async function attempt(db: Db, row: DeliveryRow, requestId: string): Promise<{ row: DeliveryRow; quote: Quote }> {
  const outcome = await outcomeOf(db, row, requestId);
  const at = new Date();

  return inTransaction(db, async (tx) => {
    const { organizationId, quoteId, revision, releasedBy } = row;
    const held = await holdQuote(tx, organizationId, quoteId);
    // It may have been revised or lost while the ERP was being asked.
    const why = whyNotToRelease(held, revision);
    const wait = outcome.kind === "later" && !why ? WAITS[row.attempts - 1] : undefined;
    const change: Partial<typeof erpDeliveries.$inferInsert> =
      outcome.kind === "delivered"
        ? {
            status: "delivered",
            nextAttemptAt: null,
            deliveredAt: at,
            lastStatus: outcome.status,
            lastError: null,
            reference: outcome.reference,
          }
        : {
            status: wait ? "pending" : "failed",
            nextAttemptAt: wait ? new Date(at.getTime() + wait) : null,
            lastStatus: outcome.status,
            lastError:
              outcome.kind === "later" && why
                ? `${outcome.error} Not tried again, because ${why}.`
                : outcome.error,
          };
    const [after] = await tx.update(erpDeliveries).set(change).where(keyOf(row)).returning();
    log(outcome.kind === "delivered" ? "info" : "warn", "erp-delivery", {
      requestId,
      organization: organizationId,
      delivery: row.id,
      quote: quoteId,
      attempt: row.attempts,
      status: after.status,
      answered: outcome.status,
    });

    if (outcome.kind !== "delivered") return { row: after, quote: held };
    await recordChanges(tx, { organizationId, by: releasedBy, requestId }, [
      {
        action: "quote.released",
        targetId: quoteId,
        detail: { deliveryId: row.id, revision, reference: outcome.reference },
      },
    ]);
    if (held.revision !== revision) return { row: after, quote: held };
    const quote = await addQuoteEvent(tx, organizationId, held, {
      kind: "released",
      at: at.toISOString(),
      by: releasedBy,
      ...(outcome.reference ? { note: `ERP reference ${outcome.reference}` } : {}),
    });
    return { row: after, quote };
  });
}

/** Hands the current revision over now, or leaves it waiting when the ERP does not answer. */
export async function releaseQuote(
  desk: Desk,
  quoteId: string,
  expected?: number,
): Promise<{ row: DeliveryRow; quote: Quote }> {
  const { organization, by } = desk.caller;
  const organizationId = organization.id;

  const taken = await desk.inOne(async ({ db: tx, audit }) => {
    const quote = await holdQuote(tx, organizationId, quoteId);
    const { revision } = quote;
    const [before] = await tx
      .select()
      .from(erpDeliveries)
      .where(
        and(
          eq(erpDeliveries.organizationId, organizationId),
          eq(erpDeliveries.quoteId, quoteId),
          eq(erpDeliveries.revision, revision),
        ),
      );
    if (before?.status === "delivered") return { row: before, quote, go: false };
    checkCurrent(quote, desk.now, expected);
    // Pending without an error means that another call is talking to the ERP right now.
    if (before?.status === "pending" && !before.lastError && before.nextAttemptAt! > desk.now) {
      return { row: before, quote, go: false };
    }
    if (before) {
      // Asked for by a person, so the count of automatic tries starts over.
      const [row] = await tx
        .update(erpDeliveries)
        .set({ ...lease(desk.now), attempts: 1 })
        .where(keyOf(before))
        .returning();
      return { row, quote, go: true };
    }
    const id = newId("dlv");
    const body = JSON.stringify({
      id,
      event: "quote.released",
      createdAt: desk.now.toISOString(),
      organization: { id: organizationId, name: organization.name },
      quote,
    });
    const [row] = await tx
      .insert(erpDeliveries)
      .values({
        organizationId,
        id,
        quoteId,
        revision,
        body,
        releasedBy: by,
        createdAt: desk.now,
        attempts: 1,
        nextAttemptAt: new Date(desk.now.getTime() + LEASE),
      })
      .returning();
    await audit("quote.release-asked", quoteId, { deliveryId: id, revision });
    return { row, quote, go: true };
  });
  if (!taken.go) return taken;

  const done = await attempt(desk.db, taken.row, desk.requestId);
  if (done.row.status !== "failed") return done;
  checkCurrent(done.quote, new Date(), done.row.revision);
  throw new ApiProblem("service-refused", `${done.row.lastError} The quote is on file but not in the ERP.`, {
    extra: { serviceStatus: done.row.lastStatus, deliveryId: done.row.id },
  });
}

const AT_ONCE = 5;

/** Tries what is due, a few at a time, until there is nothing left or the time is up. */
export async function deliverDue(
  db: Db,
  requestId: string,
  until: number,
): Promise<{ delivered: number; waiting: number; failed: number }> {
  const counts = { delivered: 0, waiting: 0, failed: 0 };
  while (Date.now() < until) {
    const now = new Date();
    const due = await inTransaction(db, async (tx) => {
      const found = await tx
        .select({ organizationId: erpDeliveries.organizationId, id: erpDeliveries.id })
        .from(erpDeliveries)
        .where(and(eq(erpDeliveries.status, "pending"), lte(erpDeliveries.nextAttemptAt, now)))
        .orderBy(asc(erpDeliveries.nextAttemptAt))
        .limit(AT_ONCE)
        .for("update", { skipLocked: true });
      if (found.length === 0) return [];
      return tx
        .update(erpDeliveries)
        .set(lease(now))
        .where(or(...found.map(keyOf)))
        .returning();
    });
    if (due.length === 0) break;
    const done = await Promise.allSettled(due.map((row) => attempt(db, row, requestId)));
    for (const [i, result] of done.entries()) {
      if (result.status === "rejected") {
        // The others go on. This one comes up again when its lease is over.
        const { organizationId, id } = due[i];
        log("error", "erp-delivery", { requestId, organization: organizationId, delivery: id, ...errorFields(result.reason) });
        counts.waiting += 1;
        continue;
      }
      const { status } = result.value.row;
      counts[status === "pending" ? "waiting" : status] += 1;
    }
  }
  return counts;
}
