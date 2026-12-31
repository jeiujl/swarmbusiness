import { and, asc, eq, lte, ne, or, sql } from "drizzle-orm";
import type { Quote } from "@/lib/types";
import { inTransaction, type Db } from "@/server/db/client";
import { TO_CHANGE } from "@/server/db/locks";
import { erpDeliveries } from "@/server/db/schema";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { errorFields, log } from "@/server/log";
import { handOff, type Handoff } from "@/server/outbound/erp";
import { pause } from "@/server/outbound/http";
import { nowKnown } from "@/server/progress";
import { auditor } from "@/server/services/audit";
import {
  deliveriesOf,
  deliveryKey,
  hasOpenEnd,
  isRunning,
  lastWord,
  noteUnknown,
  sentSoFar,
  tookTooLate,
  whyNotToRelease,
  type DeliveryRow,
} from "@/server/services/deliveries";
import type { Desk } from "@/server/services/desk";
import { checkCurrent } from "@/server/services/email";
import { addQuoteEvent, holdQuote } from "@/server/services/quotes";

/**
 * Releasing quotes to the ERP. What is sent is written down first, so an order
 * is never lost between the two systems: whatever could not be handed over is
 * tried again by POST /cron/deliver, with the same body under the same id, for as
 * long as the quote may still go.
 *
 * A try can also end without anybody here knowing how: the process stops, or the
 * ERP takes the order and the line breaks. Such a delivery is unsettled until the
 * ERP says yes to it under the same id. deliveries.ts says how the record puts it.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** How long to wait after each try that got no answer. After the last one a person has to look. */
export const WAITS = [1 * MINUTE, 5 * MINUTE, 30 * MINUTE, 2 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR];

/** While a try is running, nobody else picks the delivery up. Well over the time a try can take. */
const LEASE = 2 * MINUTE;

/**
 * Counts the try and takes the delivery for as long as it can last. Where the try
 * before it was cut short, the ERP may have the order, and nobody here knows.
 */
const lease = (now: Date) => ({
  status: "pending" as const,
  attempts: sql`${erpDeliveries.attempts} + 1`,
  sent: sql`${sentSoFar} + 1`,
  nextAttemptAt: new Date(now.getTime() + LEASE),
  unsettled: sql`${erpDeliveries.unsettled} or ${hasOpenEnd} or (${erpDeliveries.status} = 'pending' and ${erpDeliveries.lastError} is null)`,
  lastError: null,
});

/** What came of a try. stopped where the ERP was not called at all. */
type Outcome = Handoff | { kind: "stopped" };

/** Asks the ERP, unless the quote may not go any more or the tries are used up. */
async function outcomeOf(db: Db, row: DeliveryRow, requestId: string): Promise<Outcome> {
  const { organizationId, id, quoteId, revision, attempts, body } = row;
  // Tries that were cut short, by a restart for one, count as well.
  if (attempts > WAITS.length + 1) return { kind: "stopped" };
  const quote = await inTransaction(db, (tx) => holdQuote(tx, organizationId, quoteId));
  if (whyNotToRelease(quote, revision)) return { kind: "stopped" };
  try {
    return await handOff({ id, event: "quote.released", body });
  } catch (error) {
    log("error", "erp-delivery", { requestId, organization: organizationId, delivery: id, ...errorFields(error) });
    return { kind: "later", status: null, error: "The call to the ERP failed on our side.", unsure: true };
  }
}

type Change = Partial<typeof erpDeliveries.$inferInsert>;

const delivered = ({ status, reference }: Extract<Handoff, { kind: "delivered" }>, tooLate: string | null, at: Date): Change => ({
  status: "delivered",
  nextAttemptAt: null,
  deliveredAt: at,
  lastStatus: status,
  // Kept beside the yes, because somebody still has to do something about it.
  lastError: tooLate,
  reference,
  unsettled: false,
});

/** Without a yes, it waits for the next try or ends here. */
function notDelivered(row: DeliveryRow, outcome: Exclude<Outcome, { kind: "delivered" }>, why: string | null, at: Date): Change {
  if (outcome.kind === "stopped") {
    // It was counted when it was taken up, and then the ERP was not called.
    const before = { ...row, sent: row.sent - 1 };
    return {
      status: "failed",
      nextAttemptAt: null,
      attempts: row.attempts - 1,
      sent: before.sent,
      lastError: lastWord(before, why),
    };
  }
  const { kind, status, error } = outcome;
  const unsettled = row.unsettled || outcome.unsure;
  const known = { unsettled, lastStatus: status, lastError: error };
  const wait = kind === "later" && !why ? WAITS[row.attempts - 1] : undefined;
  if (wait) return { ...known, status: "pending", nextAttemptAt: new Date(at.getTime() + wait) };
  return {
    ...known,
    status: "failed",
    nextAttemptAt: null,
    lastError: lastWord({ ...row, ...known }, kind === "later" ? why : null),
  };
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
  const held = await holdQuote(tx, organizationId, quoteId);
  const arrived = outcome.kind === "delivered";
  const tooLate = arrived ? tookTooLate(row, outcome.reference, held) : null;
  const change = arrived
    ? delivered(outcome, tooLate, at)
    : notDelivered(row, outcome, whyNotToRelease(held, revision), at);
  // That the ERP has it stays true, whatever a slower try has to say. Any other news is only for the try at hand.
  const stillOurs = arrived
    ? ne(erpDeliveries.status, "delivered")
    : and(
        eq(erpDeliveries.status, "pending"),
        eq(erpDeliveries.attempts, row.attempts),
        eq(erpDeliveries.nextAttemptAt, row.nextAttemptAt!),
      );
  const [after] = await tx.update(erpDeliveries).set(change).where(and(deliveryKey(row), stillOurs)).returning();
  log(arrived ? "info" : "warn", "erp-delivery", {
    requestId,
    organization: organizationId,
    delivery: row.id,
    quote: quoteId,
    attempt: row.attempts,
    status: after?.status ?? "overtaken",
    answered: outcome.kind === "stopped" ? null : outcome.status,
  });
  if (!after) {
    const [current] = await tx.select().from(erpDeliveries).where(deliveryKey(row));
    return { row: current, quote: held };
  }
  const { audit } = auditor(tx, { organizationId, by: releasedBy, requestId });
  if (!arrived) {
    if (after.status === "failed" && after.unsettled) await noteUnknown(audit, after, after.lastError!);
    return { row: after, quote: held };
  }

  const { reference } = outcome;
  await audit("quote.released", quoteId, { deliveryId: row.id, revision, reference, ...(tooLate && { note: tooLate }) });
  const isEarlier = held.revision !== revision;
  const note = [isEarlier && `Revision ${revision}`, reference && `ERP reference ${reference}`].filter(Boolean).join(", ");
  const quote = await addQuoteEvent(tx, organizationId, held, {
    kind: "released",
    at: at.toISOString(),
    by: releasedBy,
    ...(note && { note }),
    ...(isEarlier && { revision }),
  });
  return { row: after, quote };
}

/** Between tries to write something down, in ms. */
const PAUSES = [200, 1000];

/** Notes what came of a try. What the ERP said cannot be asked for twice, so it is worth more than one go to keep it. */
async function keep(db: Db, row: DeliveryRow, outcome: Outcome, requestId: string): Promise<{ row: DeliveryRow; quote: Quote }> {
  for (let i = 0; ; i++) {
    try {
      return await inTransaction(db, (tx) => noteOutcome(tx, row, outcome, requestId));
    } catch (error) {
      if (i >= PAUSES.length) throw error;
      await pause(PAUSES[i]);
    }
  }
}

const AGAIN = "It is asked again by itself, under the same id.";

/** Makes the try somebody is waiting for. The delivery has to be leased. */
async function attemptNow(db: Db, row: DeliveryRow, requestId: string): Promise<{ row: DeliveryRow; quote: Quote }> {
  const { quoteId } = row;
  nowKnown("The ERP was not asked yet. That happens by itself later.");
  const outcome = await outcomeOf(db, row, requestId);
  if (outcome.kind === "stopped") return keep(db, row, outcome, requestId);
  if (outcome.kind !== "delivered") {
    const has = row.unsettled || outcome.unsure ? `We do not know whether it has ${quoteId}.` : `It does not have ${quoteId}.`;
    nowKnown(`${outcome.error} ${has} ${AGAIN}`);
    return keep(db, row, outcome, requestId);
  }
  const took = `The ERP took ${quoteId}${outcome.reference ? ` as ${outcome.reference}` : ""}`;
  nowKnown(`${took}, and our note of it may be missing. ${AGAIN}`);
  const kept = await keep(db, row, outcome, requestId);
  nowKnown(`${took}, and that is on file.`);
  return kept;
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
    const all = await deliveriesOf(tx, organizationId, quoteId);
    const before = all.find((delivery) => delivery.revision === revision);
    if (before?.status === "delivered") return { row: before, quote, go: false };
    checkCurrent(quote, desk.now, expected);
    if (before && isRunning(before, desk.now)) return { row: before, quote, go: false };

    if (before) {
      // Asked for by a person, so the count of automatic tries starts over.
      const [row] = await tx
        .update(erpDeliveries)
        .set({ ...lease(desk.now), attempts: 1, releasedBy: by })
        .where(deliveryKey(before))
        .returning();
      await audit("quote.release-asked", quoteId, { deliveryId: before.id, revision, again: true });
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
        sent: 1,
        nextAttemptAt: new Date(desk.now.getTime() + LEASE),
      })
      .returning();
    await audit("quote.release-asked", quoteId, { deliveryId: id, revision });
    return { row, quote, go: true };
  });
  if (!taken.go) return taken;

  const { row, quote } = await attemptNow(desk.db, taken.row, desk.requestId);
  if (row.status === "delivered") return { row, quote };
  // Whoever asked has to hear that the ERP may have it, even where the quote has moved on.
  const unknown = row.status === "failed" && row.unsettled ? ` ${row.lastError}` : "";
  try {
    checkCurrent(quote, new Date(), row.revision);
  } catch (error) {
    throw unknown && error instanceof ApiProblem
      ? new ApiProblem(error.code, `${error.detail}${unknown}`, error.more)
      : error;
  }
  if (row.status === "pending") return { row, quote };
  throw new ApiProblem("service-refused", unknown.trim() || `${row.lastError} The quote is on file but not in the ERP.`, {
    extra: { serviceStatus: row.lastStatus, deliveryId: row.id },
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
        .where(or(...found.map(deliveryKey)))
        .returning();
    });
    if (due.length === 0) break;
    const tried = due.map(async (row) => keep(db, row, await outcomeOf(db, row, requestId), requestId));
    const done = await Promise.allSettled(tried);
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
