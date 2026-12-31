import { and, eq, inArray, sql } from "drizzle-orm";
import { quoteStatus } from "@/lib/quotes";
import type { Quote, QuoteEvent } from "@/lib/types";
import type { Db } from "@/server/db/client";
import { eventToRow, quoteFromRows, quoteToRows } from "@/server/db/map";
import {
  customers,
  erpDeliveries,
  organizations,
  quoteEvents,
  quoteLines,
  quoteRevisions,
  quotes,
} from "@/server/db/schema";
import { ApiProblem, notFound } from "@/server/http/problem";
import { same } from "@/server/same";

/** Filing quotes and reading them back. A revision never changes once it is filed. */

/** Before any quote expires, so only what happened to it counts. Expiry is a matter of the day. */
const settledStatus = (quote: Quote) =>
  quoteStatus(quote, new Date(0)) as Exclude<ReturnType<typeof quoteStatus>, "expired">;

/** Why a revision has no business in the ERP any more, as the end of a sentence. Null while it has. */
export function whyNotToRelease(quote: Quote, revision: number): string | null {
  if (quote.revision > revision) return `revision ${quote.revision} replaced it`;
  return settledStatus(quote) === "lost" ? "the quote was marked as lost" : null;
}

/** Whatever still waits for the ERP stays here. A try that is running finds out by itself. */
async function stopDeliveries(tx: Db, organizationId: string, quote: Quote): Promise<void> {
  const waiting = await tx
    .select({ id: erpDeliveries.id, revision: erpDeliveries.revision })
    .from(erpDeliveries)
    .where(
      and(
        eq(erpDeliveries.organizationId, organizationId),
        eq(erpDeliveries.quoteId, quote.id),
        eq(erpDeliveries.status, "pending"),
      ),
    );
  for (const { id, revision } of waiting) {
    const why = whyNotToRelease(quote, revision);
    if (!why) continue;
    await tx
      .update(erpDeliveries)
      .set({ status: "failed", nextAttemptAt: null, lastError: `Not sent, because ${why}.` })
      .where(and(eq(erpDeliveries.organizationId, organizationId), eq(erpDeliveries.id, id)));
  }
}

/**
 * The next number, taken in the transaction that files the quote. The row stays
 * locked until then, so two approvals at once get two numbers, and one that
 * fails gives its number back.
 */
export async function nextQuoteId(tx: Db, organizationId: string): Promise<string> {
  const [row] = await tx
    .update(organizations)
    .set({ nextQuoteNumber: sql`${organizations.nextQuoteNumber} + 1` })
    .where(eq(organizations.id, organizationId))
    .returning({ next: organizations.nextQuoteNumber });
  return `Q-${row.next - 1}`;
}

/** Writes one revision, and makes it the one that counts. */
export async function fileQuote(
  tx: Db,
  organizationId: string,
  quote: Quote,
  { orderId = null, eventsOnFile }: { orderId?: string | null; eventsOnFile: number },
): Promise<void> {
  const { revision, lines, events } = quoteToRows(organizationId, quote);
  const current = {
    revision: quote.revision,
    status: settledStatus(quote),
    filedAt: revision.createdAt,
    validUntil: revision.validUntil,
  };
  await tx
    .insert(quotes)
    .values({ organizationId, id: quote.id, orderId, ...current })
    .onConflictDoUpdate({ target: [quotes.organizationId, quotes.id], set: current });
  await tx.insert(quoteRevisions).values(revision);
  if (lines.length > 0) await tx.insert(quoteLines).values(lines);
  const added = events.slice(eventsOnFile);
  if (added.length > 0) await tx.insert(quoteEvents).values(added);
  await stopDeliveries(tx, organizationId, quote);
}

/** The current revision of several quotes, in the order of the ids given. */
export async function readQuotes(
  db: Db,
  organizationId: string,
  quoteIds: string[],
): Promise<{ quote: Quote; orderId: string | null }[]> {
  if (quoteIds.length === 0) return [];
  const [rows, lines, events] = await Promise.all([
    db
      .select({ revision: quoteRevisions, orderId: quotes.orderId })
      .from(quotes)
      .innerJoin(
        quoteRevisions,
        and(
          eq(quoteRevisions.organizationId, quotes.organizationId),
          eq(quoteRevisions.quoteId, quotes.id),
          eq(quoteRevisions.revision, quotes.revision),
        ),
      )
      .where(and(eq(quotes.organizationId, organizationId), inArray(quotes.id, quoteIds))),
    db
      .select()
      .from(quoteLines)
      .where(and(eq(quoteLines.organizationId, organizationId), inArray(quoteLines.quoteId, quoteIds))),
    db
      .select()
      .from(quoteEvents)
      .where(
        and(eq(quoteEvents.organizationId, organizationId), inArray(quoteEvents.quoteId, quoteIds)),
      ),
  ]);
  const byId = new Map(rows.map((row) => [row.revision.quoteId, row]));
  return quoteIds.flatMap((id) => {
    const found = byId.get(id);
    if (!found) return [];
    const { revision, orderId } = found;
    const quote = quoteFromRows(
      revision,
      lines.filter((l) => l.quoteId === id && l.revision === revision.revision),
      events.filter((e) => e.quoteId === id),
    );
    return [{ quote, orderId }];
  });
}

/** One quote: the revision that counts, or an earlier one. */
export async function readQuote(
  db: Db,
  organizationId: string,
  quoteId: string,
  revision?: number,
): Promise<{ quote: Quote; orderId: string | null; revisions: number }> {
  const [current] = await readQuotes(db, organizationId, [quoteId]);
  if (!current) throw notFound("quote");
  const revisions = current.quote.revision;
  if (revision === undefined || revision === revisions) return { ...current, revisions };

  const of = <T extends typeof quoteRevisions | typeof quoteLines>(table: T) =>
    and(
      eq(table.organizationId, organizationId),
      eq(table.quoteId, quoteId),
      eq(table.revision, revision),
    );
  const [row] = await db.select().from(quoteRevisions).where(of(quoteRevisions));
  if (!row) {
    throw new ApiProblem("not-found", `${quoteId} has no revision ${revision}. The latest is ${revisions}.`);
  }
  const lines = await db.select().from(quoteLines).where(of(quoteLines));
  // What happened to the quote belongs to the quote, not to one version of it.
  return { ...current, quote: { ...quoteFromRows(row, lines, []), events: current.quote.events }, revisions };
}

/** Holds a quote until the transaction ends, so that what happens to it happens in order. */
export async function holdQuote(tx: Db, organizationId: string, quoteId: string): Promise<Quote> {
  const [held] = await tx
    .select({ id: quotes.id })
    .from(quotes)
    .where(and(eq(quotes.organizationId, organizationId), eq(quotes.id, quoteId)))
    .for("update");
  if (!held) throw notFound("quote");
  return (await readQuote(tx, organizationId, quoteId)).quote;
}

/** Adds to a quote's history. The quote has to be held. */
export async function addQuoteEvent(
  tx: Db,
  organizationId: string,
  quote: Quote,
  event: QuoteEvent,
): Promise<Quote> {
  const after = { ...quote, events: [...quote.events, event] };
  await tx.insert(quoteEvents).values(eventToRow(organizationId, quote.id, event));
  await tx
    .update(quotes)
    .set({ status: settledStatus(after) })
    .where(and(eq(quotes.organizationId, organizationId), eq(quotes.id, quote.id)));
  if (event.kind === "lost") await stopDeliveries(tx, organizationId, after);
  return after;
}

/* ------------------------------------------------------------------ */
/* Quotes that were approved in a browser                              */
/* ------------------------------------------------------------------ */

/** As it would come back out: rounded to what the columns hold. */
function asStored(organizationId: string, quote: Quote): Quote {
  const { revision, lines, events } = quoteToRows(organizationId, quote);
  return quoteFromRows(
    revision,
    lines,
    events.map((event, id) => ({ ...event, id })),
  );
}

/** Each approval opens a chapter. Whatever happened to that revision belongs to it. */
function chapters(events: QuoteEvent[]): QuoteEvent[][] {
  const out: QuoteEvent[][] = [];
  for (const event of events) {
    if (event.kind === "approved" || event.kind === "revised" || out.length === 0) out.push([event]);
    else out[out.length - 1].push(event);
  }
  return out;
}

/**
 * What a browser knows that is not on file yet, or null when the two do not
 * tell of the same approvals.
 *
 * Both sides note down that a quote was sent or released, a second apart, so a
 * step that is on file for a revision is not added again for it.
 */
function newSteps(onFile: QuoteEvent[], incoming: QuoteEvent[]): QuoteEvent[] | null {
  const known = chapters(onFile);
  const told = chapters(incoming);
  const agree = known.every(
    ([first], i) => told[i] && told[i][0].kind === first.kind && told[i][0].at === first.at,
  );
  if (!agree) return null;
  const last = known.length - 1;
  const seen = new Set(known[last].map((event) => event.kind));
  return [...told[last].filter((event) => !seen.has(event.kind)), ...told.slice(known.length).flat()];
}

const cents = (value: number) => Math.round(value * 100);

/** A quote that does not add up is refused rather than sent to anyone. */
export function checkSums(quote: Quote): void {
  const { lines, totals } = quote;
  const off = (path: string, message: string) => ({ path, message });
  const sum = (field: "extended" | "recovered") => lines.reduce((n, l) => n + l[field], 0);
  const errors = [
    ...lines.flatMap((l, i) =>
      Math.abs(l.unitPrice * l.qty - l.extended) > 0.011
        ? [off(`lines[${i}].extended`, "Is not the unit price times the quantity")]
        : [],
    ),
    ...(new Set(lines.map((l) => l.position)).size < lines.length
      ? [off("lines", "Two lines have the same position")]
      : []),
    ...(totals.lines === lines.length ? [] : [off("totals.lines", "Is not the number of lines")]),
    ...(cents(sum("extended")) === cents(totals.subtotal)
      ? []
      : [off("totals.subtotal", "Is not the sum of the lines")]),
    ...(cents(totals.subtotal + totals.freight + totals.tax) === cents(totals.total)
      ? []
      : [off("totals.total", "Is not subtotal, freight and tax together")]),
  ];
  if (errors.length === 0) return;
  throw new ApiProblem("validation-failed", `This quote does not add up. ${errors[0].path}: ${errors[0].message}.`, {
    errors,
  });
}

/**
 * Stores a quote under the number it was given in the browser.
 *
 * Sending the same one again changes nothing, and events that were added since
 * are picked up. A later revision is filed on top of the earlier ones.
 */
export async function storeQuote(
  tx: Db,
  organizationId: string,
  given: Quote,
): Promise<{ quote: Quote; stored: "new" | "revised" | "updated" | "unchanged" }> {
  checkSums(given);
  const quote = asStored(organizationId, given);

  if (quote.customer.id) {
    const [known] = await tx
      .select({ id: customers.id })
      .from(customers)
      .where(and(eq(customers.organizationId, organizationId), eq(customers.id, quote.customer.id)));
    if (!known) {
      throw new ApiProblem("validation-failed", `There is no account ${quote.customer.id}.`, {
        errors: [{ path: "customer.id", message: "Is not one of your accounts" }],
      });
    }
  }

  // Everyone who files under a number goes through this row, so they take turns.
  const number = Number(quote.id.slice(2));
  await tx
    .update(organizations)
    .set({ nextQuoteNumber: sql`greatest(${organizations.nextQuoteNumber}, ${number + 1})` })
    .where(eq(organizations.id, organizationId));

  const taken = (why: string) =>
    new ApiProblem("quote-number-taken", `${quote.id} is already on file ${why}.`);
  const [onFile] = await readQuotes(tx, organizationId, [quote.id]);
  if (!onFile) {
    await fileQuote(tx, organizationId, quote, { eventsOnFile: 0 });
    return { quote, stored: "new" };
  }

  const earlier = onFile.quote;
  if (onFile.orderId) throw taken("for an order that was approved through the API");
  if (earlier.receivedAt !== quote.receivedAt || earlier.sourceTitle !== quote.sourceTitle) {
    throw taken("for another request");
  }
  if (quote.revision < earlier.revision) {
    throw taken(`at revision ${earlier.revision}, which is newer than this one`);
  }

  const added = newSteps(earlier.events, quote.events);
  if (!added) throw taken("with a different approval");

  if (quote.revision > earlier.revision) {
    const revised = { ...quote, events: [...earlier.events, ...added] };
    await fileQuote(tx, organizationId, revised, { eventsOnFile: earlier.events.length });
    return { quote: revised, stored: "revised" };
  }

  if (!same({ ...quote, events: [] }, { ...earlier, events: [] })) {
    throw taken(`at revision ${earlier.revision} with other contents. Revise it instead`);
  }
  let after = earlier;
  for (const event of added) after = await addQuoteEvent(tx, organizationId, after, event);
  return { quote: after, stored: added.length > 0 ? "updated" : "unchanged" };
}
