import { and, asc, eq, gt, lte, ne, or, sql } from "drizzle-orm";
import type { Quote } from "@/lib/types";
import { inTransaction, type Db } from "@/server/db/client";
import { TO_CHANGE } from "@/server/db/locks";
import { erpDeliveries } from "@/server/db/schema";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { errorFields, log } from "@/server/log";
import { handOff, type Handoff } from "@/server/outbound/erp";
import { pause } from "@/server/outbound/http";
import { recordChanges } from "@/server/services/audit";
import type { Desk } from "@/server/services/desk";
import { checkCurrent } from "@/server/services/email";
import { addQuoteEvent, holdQuote, whyNotToRelease } from "@/server/services/quotes";

/**
 * Releasing quotes to the ERP. What is sent is written down first, so an order
 * is never lost between the two systems: whatever could not be handed over is
 * tried again by POST /cron/deliver, with the same body under the same id.
 *
 * A try can also end without anybody here knowing how: the process stops, or the
 * ERP takes the order and the line breaks. Such a delivery is unsettled until the
 * ERP says yes to it under the same id. When it can no longer be asked, the row
 * says that nobody knows.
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

/**
 * Counts the try and takes the delivery for as long as it can last. Where the try
 * before it was cut short, the ERP may have the order, and nobody here knows.
 */
const lease = (now: Date) => ({
  status: "pending" as const,
  attempts: sql`${erpDeliveries.attempts} + 1`,
  nextAttemptAt: new Date(now.getTime() + LEASE),
  unsettled: sql`${erpDeliveries.unsettled} or (${erpDeliveries.status} = 'pending' and ${erpDeliveries.lastError} is null)`,
  lastError: null,
});

const isRunning = ({ status, lastError, nextAttemptAt }: DeliveryRow, now: Date) =>
  status === "pending" && lastError === null && nextAttemptAt! > now;

/** For the record, where nothing else can be said. */
const nobodyKnows = (quoteId: string) =>
  `We do not know whether the ERP has it. Look for order ${quoteId} there.`;

/** What came of a try, or why there was none. */
type Outcome = Handoff | { kind: "stopped"; status: null; error: string };

/** Where the quote stands by now. The transaction holds it. */
async function standing(tx: Db, { organizationId, quoteId, revision }: DeliveryRow) {
  const held = await holdQuote(tx, organizationId, quoteId);
  const why = whyNotToRelease(held, revision);
  if (!why) return { held, why, overtaken: false };
  const [later] = await tx
    .select({ id: erpDeliveries.id })
    .from(erpDeliveries)
    .where(
      and(
        eq(erpDeliveries.organizationId, organizationId),
        eq(erpDeliveries.quoteId, quoteId),
        gt(erpDeliveries.revision, revision),
      ),
    )
    .limit(1);
  // Once a later revision is on its way, an earlier one must not arrive behind it.
  return { held, why, overtaken: later !== undefined };
}

interface Try {
  requestId: string;
  /** To find out about an earlier revision while the next one is held back. */
  settling?: boolean;
}

/** Asks the ERP, unless the quote has moved on or the tries are used up. */
async function outcomeOf(db: Db, row: DeliveryRow, { requestId, settling = false }: Try): Promise<Outcome> {
  const { organizationId, id, attempts, body, unsettled } = row;
  // Tries that were cut short, by a restart for one, count as well.
  if (attempts > WAITS.length + 1) {
    return { kind: "stopped", status: null, error: `None of ${attempts - 1} tries came to an end.` };
  }
  const { why, overtaken } = await inTransaction(db, (tx) => standing(tx, row));
  if (why && !unsettled) return { kind: "stopped", status: null, error: `Not sent, because ${why}.` };
  if (why && overtaken && !settling) {
    return { kind: "stopped", status: null, error: `Not tried again, because ${why}.` };
  }
  try {
    // The ERP takes each delivery id once, so this also tells whether it has the order.
    return await handOff({ id, event: "quote.released", body });
  } catch (error) {
    log("error", "erp-delivery", { requestId, organization: organizationId, delivery: id, ...errorFields(error) });
    return { kind: "later", status: null, error: "The call to the ERP failed on our side.", unsure: true };
  }
}

/** Writes down what came of a try, unless the delivery has moved on without it. */
async function noteOutcome(
  tx: Db,
  row: DeliveryRow,
  outcome: Outcome,
  requestId: string,
): Promise<{ row: DeliveryRow; quote: Quote }> {
  const { organizationId, quoteId, revision, releasedBy } = row;
  const at = new Date();
  // It may have been revised or lost while the ERP was being asked.
  const { held, why, overtaken } = await standing(tx, row);
  const delivered = outcome.kind === "delivered";
  const unsettled = !delivered && (row.unsettled || (outcome.kind === "later" && outcome.unsure));
  const goesOn = outcome.kind === "later" && (!why || (unsettled && !overtaken));
  const wait = goesOn ? WAITS[row.attempts - 1] : undefined;
  const change: Partial<typeof erpDeliveries.$inferInsert> = delivered
    ? {
        status: "delivered",
        nextAttemptAt: null,
        deliveredAt: at,
        lastStatus: outcome.status,
        lastError: null,
        reference: outcome.reference,
        unsettled,
      }
    : {
        status: wait ? "pending" : "failed",
        nextAttemptAt: wait ? new Date(at.getTime() + wait) : null,
        lastStatus: outcome.status,
        lastError: [
          outcome.error,
          ...(outcome.kind === "later" && !goesOn ? [`Not tried again, because ${why}.`] : []),
          ...(unsettled && !wait ? [nobodyKnows(quoteId)] : []),
        ].join(" "),
        unsettled,
      };
  // That the ERP has it stays true, whatever a slower try has to say. Any other news is only for the try at hand.
  const stillOurs = delivered
    ? ne(erpDeliveries.status, "delivered")
    : and(
        eq(erpDeliveries.status, "pending"),
        eq(erpDeliveries.attempts, row.attempts),
        eq(erpDeliveries.nextAttemptAt, row.nextAttemptAt!),
      );
  const [after] = await tx.update(erpDeliveries).set(change).where(and(keyOf(row), stillOurs)).returning();
  log(delivered ? "info" : "warn", "erp-delivery", {
    requestId,
    organization: organizationId,
    delivery: row.id,
    quote: quoteId,
    attempt: row.attempts,
    status: after?.status ?? "overtaken",
    answered: outcome.status,
  });
  if (!after) {
    const [current] = await tx.select().from(erpDeliveries).where(keyOf(row));
    return { row: current, quote: held };
  }
  if (!delivered) return { row: after, quote: held };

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
}

/** Between tries to write something down, in ms. */
const PAUSES = [200, 1000];

/** Makes one try, and writes down what came of it. The delivery has to be leased. */
async function attempt(db: Db, row: DeliveryRow, asked: Try): Promise<{ row: DeliveryRow; quote: Quote }> {
  const outcome = await outcomeOf(db, row, asked);
  for (let i = 0; ; i++) {
    try {
      return await inTransaction(db, (tx) => noteOutcome(tx, row, outcome, asked.requestId));
    } catch (error) {
      // What the ERP said cannot be asked for twice, so it is worth more than one try to keep it.
      if (i >= PAUSES.length) throw error;
      await pause(PAUSES[i]);
    }
  }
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
    const all = await tx
      .select()
      .from(erpDeliveries)
      .where(and(eq(erpDeliveries.organizationId, organizationId), eq(erpDeliveries.quoteId, quoteId)))
      .orderBy(asc(erpDeliveries.revision));
    const before = all.find((delivery) => delivery.revision === revision);
    if (before?.status === "delivered") return { row: before, quote, go: false, open: [] };
    checkCurrent(quote, desk.now, expected);
    if (before && isRunning(before, desk.now)) return { row: before, quote, go: false, open: [] };

    // Earlier revisions nobody knows about. They are settled before this one goes.
    const open: DeliveryRow[] = [];
    for (const delivery of all) {
      if (delivery.revision >= revision || delivery.status !== "pending" || isRunning(delivery, desk.now)) continue;
      open.push(...(await tx.update(erpDeliveries).set(lease(desk.now)).where(keyOf(delivery)).returning()));
    }
    if (before) {
      // Asked for by a person, so the count of automatic tries starts over.
      const [row] = await tx
        .update(erpDeliveries)
        .set({ ...lease(desk.now), attempts: 1, releasedBy: by })
        .where(keyOf(before))
        .returning();
      await audit("quote.release-asked", quoteId, { deliveryId: before.id, revision, again: true });
      return { row, quote, go: true, open };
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
    return { row, quote, go: true, open };
  });
  if (!taken.go) return taken;

  const { requestId } = desk;
  for (const row of taken.open) await attempt(desk.db, row, { requestId, settling: true });
  const done = await attempt(desk.db, taken.row, { requestId });
  if (done.row.status === "delivered") return done;
  checkCurrent(done.quote, new Date(), done.row.revision);
  if (done.row.status === "pending") return done;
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
        .for(TO_CHANGE, { skipLocked: true });
      if (found.length === 0) return [];
      return tx
        .update(erpDeliveries)
        .set(lease(now))
        .where(or(...found.map(keyOf)))
        .returning();
    });
    if (due.length === 0) break;
    const done = await Promise.allSettled(due.map((row) => attempt(db, row, { requestId })));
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
