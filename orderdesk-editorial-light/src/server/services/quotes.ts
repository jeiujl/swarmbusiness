import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { quoteStatus } from "@/lib/quotes";
import type { Quote, QuoteEvent } from "@/lib/types";
import { eventsOf, whichThereAre } from "@/lib/versions";
import type { Db } from "@/server/db/client";
import { eventToRow, quoteFromRows, quoteToRows } from "@/server/db/map";
import { TO_CHANGE } from "@/server/db/locks";
import {
  organizations,
  people,
  quoteEvents,
  quoteLines,
  quoteRevisions,
  quotes,
} from "@/server/db/schema";
import { oneLine } from "@/server/api/schemas";
import { ApiProblem, notFound } from "@/server/http/problem";
import { same } from "@/server/same";
import { stopDeliveries } from "@/server/services/deliveries";
import type { Desk } from "@/server/services/desk";
import { asTold, checkFigures, type CheckedQuote } from "@/server/services/filing";

/** Filing quotes and reading them back. A revision never changes once it is filed. */

/** Before any quote expires, so only what happened to it counts. Expiry is a matter of the day. */
const settledStatus = (quote: Quote) =>
  quoteStatus(quote, new Date(0)) as Exclude<ReturnType<typeof quoteStatus>, "expired">;

/**
 * The first number nobody has used. The row stays locked until the transaction
 * ends, so everyone who files a quote takes turns.
 */
async function holdNextNumber(tx: Db, organizationId: string): Promise<number> {
  const [row] = await tx
    .select({ next: organizations.nextQuoteNumber })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .for(TO_CHANGE);
  const isTaken = async (number: number) => {
    const [found] = await tx
      .select({ id: quotes.id })
      .from(quotes)
      .where(and(eq(quotes.organizationId, organizationId), eq(quotes.id, `Q-${number}`)));
    return found !== undefined;
  };
  let { next } = row;
  while (await isTaken(next)) next += 1;
  return next;
}

const countOnFrom = (tx: Db, organizationId: string, number: number) =>
  tx
    .update(organizations)
    .set({ nextQuoteNumber: sql`greatest(${organizations.nextQuoteNumber}, ${number + 1})` })
    .where(eq(organizations.id, organizationId));

/**
 * The next number, taken in the transaction that files the quote: two approvals
 * at once get two numbers, and one that fails gives its number back.
 */
export async function nextQuoteId(tx: Db, organizationId: string): Promise<string> {
  const number = await holdNextNumber(tx, organizationId);
  await countOnFrom(tx, organizationId, number);
  return `Q-${number}`;
}

/** Writes one revision, and makes it the one that counts. */
export async function fileQuote(
  shift: Pick<Desk, "db" | "now" | "audit">,
  organizationId: string,
  quote: Quote,
  { orderId = null, eventsOnFile }: { orderId?: string | null; eventsOnFile: number },
): Promise<void> {
  const { db: tx } = shift;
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
  await stopDeliveries(shift, organizationId, quote);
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

export interface Version {
  revision: number;
  approvedAt: string;
  approvedBy: string;
  lines: number;
  total: number;
  /** What had happened to it when the next one replaced it. */
  events: QuoteEvent[];
}

/** Every revision that is on file, the oldest first. One that was approved in a browser can start later than the first. */
export async function versionsOnFile(db: Db, organizationId: string, newest: Quote): Promise<Version[]> {
  const rows = await db
    .select({
      revision: quoteRevisions.revision,
      approvedAt: quoteRevisions.createdAt,
      approvedBy: quoteRevisions.approvedBy,
      lines: quoteRevisions.lineCount,
      total: quoteRevisions.total,
    })
    .from(quoteRevisions)
    .where(and(eq(quoteRevisions.organizationId, organizationId), eq(quoteRevisions.quoteId, newest.id)))
    .orderBy(asc(quoteRevisions.revision));
  return rows.map((row) => ({ ...row, approvedAt: row.approvedAt.toISOString(), events: eventsOf(newest, row.revision) }));
}

/** One quote: the revision that counts, or an earlier one as it was when it was replaced. */
export async function readQuote(
  db: Db,
  organizationId: string,
  quoteId: string,
  revision?: number,
): Promise<{ quote: Quote; newest: Quote; orderId: string | null }> {
  const [current] = await readQuotes(db, organizationId, [quoteId]);
  if (!current) throw notFound("quote");
  const { quote: newest, orderId } = current;
  if (revision === undefined || revision === newest.revision) return { quote: newest, newest, orderId };

  const of = <T extends typeof quoteRevisions | typeof quoteLines>(table: T) =>
    and(
      eq(table.organizationId, organizationId),
      eq(table.quoteId, quoteId),
      eq(table.revision, revision),
    );
  const [row] = await db.select().from(quoteRevisions).where(of(quoteRevisions));
  if (!row) {
    const versions = await versionsOnFile(db, organizationId, newest);
    throw new ApiProblem(
      "not-found",
      `${quoteId} has no revision ${revision}. ${whichThereAre(versions.map((version) => version.revision))}`,
    );
  }
  const lines = await db.select().from(quoteLines).where(of(quoteLines));
  return { quote: { ...quoteFromRows(row, lines, []), events: eventsOf(newest, revision) }, newest, orderId };
}

/** Holds a quote that may be on file, and reads it. */
async function holdIfOnFile(tx: Db, organizationId: string, quoteId: string) {
  const [held] = await tx
    .select({ id: quotes.id })
    .from(quotes)
    .where(and(eq(quotes.organizationId, organizationId), eq(quotes.id, quoteId)))
    .for(TO_CHANGE);
  return held ? (await readQuotes(tx, organizationId, [quoteId]))[0] : null;
}

/** Holds a quote until the transaction ends, so that what happens to it happens in order. */
export async function holdQuote(tx: Db, organizationId: string, quoteId: string): Promise<Quote> {
  const held = await holdIfOnFile(tx, organizationId, quoteId);
  if (!held) throw notFound("quote");
  return held.quote;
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
  return after;
}

/** Adds what somebody reports. A quote that is lost goes nowhere any more. */
export async function addNews(
  shift: Pick<Desk, "db" | "caller" | "now" | "audit">,
  quote: Quote,
  event: QuoteEvent,
): Promise<Quote> {
  const { id } = shift.caller.organization;
  const after = await addQuoteEvent(shift.db, id, quote, event);
  if (event.kind === "lost") await stopDeliveries(shift, id, after);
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

/** Whether two histories tell of the same approvals, as far as both of them go. */
function agree(known: QuoteEvent[][], told: QuoteEvent[][]): boolean {
  return known.every(([first], i) => !told[i] || (told[i][0].kind === first.kind && told[i][0].at === first.at));
}

/**
 * What a browser knows that is not on file yet.
 *
 * Both sides note down that a quote was sent or released, a second apart, so a
 * step that is on file for a revision is not added again for it.
 */
function newSteps(known: QuoteEvent[][], told: QuoteEvent[][]): QuoteEvent[] {
  const last = known.length - 1;
  // The ERP may have taken an earlier revision in the meantime. That says nothing about this one.
  const seen = new Set(known[last].filter(({ revision }) => revision === undefined).map((event) => event.kind));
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

/** How far past the next free number a browser may be. Further is a slip, and would use up all the others. */
const MOST_AHEAD = 100_000;

/** Whoever owns the key stands behind what is new. A shared key takes the names it is given. */
function signedBy({ key, person }: Desk["caller"], quote: Quote): Quote {
  if (!key?.personId || !person) return quote;
  return {
    ...quote,
    approval: { ...quote.approval, by: person.name },
    events: quote.events.map((event) => ({ ...event, by: person.name })),
  };
}

/**
 * Whose name on a line is enough for a price under its floor. A shared key can
 * name any manager. A key of someone's own speaks for nobody else.
 */
async function managersNamedBy({ organization, key }: Desk["caller"], tx: Db): Promise<string[]> {
  if (!key || key.personId) return [];
  const rows = await tx
    .select({ name: people.name })
    .from(people)
    .where(and(eq(people.organizationId, organization.id), eq(people.role, "manager")));
  return rows.map(({ name }) => name);
}

/**
 * Stores a quote under the number it was given in the browser.
 *
 * Sending the same one again changes nothing, and events that were added since
 * are picked up. A later revision is filed on top of the earlier ones.
 */
export async function storeQuote(
  shift: Pick<Desk, "db" | "caller" | "desk" | "now" | "audit">,
  given: Quote,
): Promise<{ stored: "new" | "revised" | "updated" | "unchanged"; detail: CheckedQuote["detail"] & { formerly?: string[] } }> {
  const { db: tx, caller, desk } = shift;
  checkSums(given);
  const organizationId = caller.organization.id;
  const quote = signedBy(caller, asStored(organizationId, { ...given, sourceTitle: oneLine(given.sourceTitle) }));
  const { id } = quote;
  const formerNumbers = (...all: string[]) => {
    const others = [...new Set(all)].filter((number) => number !== id);
    return others.length > 0 ? others : undefined;
  };

  // Everyone who files under a number goes through this row, so they take turns.
  const next = await holdNextNumber(tx, organizationId);
  const number = Number(id.slice(2));
  if (number > next + MOST_AHEAD) {
    throw new ApiProblem("validation-failed", `${id} is too far past the next free number, Q-${next}.`, {
      errors: [{ path: "id", message: `Is too far past the next free number, Q-${next}` }],
    });
  }
  await countOnFrom(tx, organizationId, number);

  const file = async (wanted: Quote, earlier: Quote | null) => {
    const formerly = formerNumbers(...(earlier?.formerIds ?? []), ...(wanted.formerIds ?? []));
    const told = { ...wanted, formerIds: formerly };
    const checked = checkFigures(told, earlier, await desk(), {
      caller,
      managers: await managersNamedBy(caller, tx),
      now: shift.now,
    });
    await fileQuote(shift, organizationId, asStored(organizationId, checked.quote), {
      eventsOnFile: earlier?.events.length ?? 0,
    });
    return { ...checked.detail, ...(formerly && { formerly }) };
  };

  const onFile = await holdIfOnFile(tx, organizationId, id);
  if (!onFile) return { stored: "new", detail: await file(quote, null) };

  /** For somebody else's quote under this number. Ours goes on under the next one. */
  const taken = (why: string) =>
    new ApiProblem(
      "quote-number-taken",
      `${id} is already on file ${why}. The next free number is Q-${next}.`,
      { extra: { nextId: `Q-${next}` } },
    );
  /** For another state of this same quote, which a new number would only file twice. */
  const differs = (why: string) => new ApiProblem("quote-number-taken", `${id} is already on file ${why}`);

  const earlier = onFile.quote;
  if (onFile.orderId) throw taken("for an order that was approved through the API");
  if (earlier.receivedAt !== quote.receivedAt || oneLine(earlier.sourceTitle) !== quote.sourceTitle) {
    throw taken("for another request");
  }
  const known = chapters(earlier.events);
  const told = chapters(quote.events);
  if (!agree(known, told)) throw taken("with a different approval");
  if (quote.revision < earlier.revision || told.length < known.length) {
    throw differs(
      `at revision ${earlier.revision}, which is newer than this one. Revise the order here to give it a number of its own.`,
    );
  }

  const added = newSteps(known, told);
  if (quote.revision > earlier.revision) {
    const revised = { ...quote, events: [...earlier.events, ...added] };
    return { stored: "revised", detail: await file(revised, earlier) };
  }
  const title = earlier.sourceTitle;
  if (!same(asTold({ ...quote, sourceTitle: title }), asTold(earlier))) {
    throw differs(`at revision ${earlier.revision} with other contents. Revise it instead.`);
  }
  let after = earlier;
  for (const event of added) after = await addNews(shift, after, event);
  return { stored: added.length > 0 ? "updated" : "unchanged", detail: {} };
}
