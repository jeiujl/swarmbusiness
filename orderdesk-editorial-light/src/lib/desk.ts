import { PERSON_BY_ID } from "@/data/company";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { RFQS } from "@/data/rfqs";
import { withAdded, type AddedLine } from "@/lib/added-lines";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import { correctionsFor } from "@/lib/corrections";
import { asking, dated, kept, keptAsFiled, place, sayAgain, type Reading } from "@/lib/decisions";
import { findRfq, isWeekend, receivedAt, rfqToDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import {
  approveAll,
  buildQuote,
  readiness,
  readWith,
  termsOf,
  workingLine,
  workingOrder,
  type Decisions,
  type OrderContext,
} from "@/lib/order";
import type { DetailsChange } from "@/lib/order-details";
import { sessionStart } from "@/lib/session";
import type {
  CategoryId,
  EngineResult,
  LineDecision,
  MarginRules,
  OrderHeader,
  Quote,
  QuoteEvent,
  Readiness,
  Rfq,
  SourceDoc,
  Tier,
  WorkingOrder,
} from "@/lib/types";

/**
 * Turns documents and saved work into open orders. Everything here is derived
 * and cached, never stored, and runs in the browser only (see session.ts).
 */

/** What people have done with one document. The engine's answer is recomputed, not saved. */
export interface Work {
  /**
   * As they were saved, a line may have another number by now. Only the work of
   * an OpenOrder has them by the numbers of today.
   */
  decisions: Decisions;
  /** What the request says since somebody put its text right. Absent means it is read as it came in. */
  text?: string;
  /** Lines put on the order by hand. */
  added?: AddedLine[];
  /** Set when a person picked the account. Absent means the engine's answer stands. */
  customerId?: string | null;
  /** What a person set about the whole order: how it goes, when, where to. The rest is as they wrote it. */
  details?: DetailsChange;
  /** Name of whoever set them last. */
  detailsBy?: string;
  /** Person id of whoever it was handed to, or who was signed in when it was pasted. Absent means the owner on the request. */
  owner?: string;
  /** Marked as not a request, and out of the queue. */
  setAside?: boolean;
  /** Seconds of attention so far. See spend(). */
  seconds: number;
  /** Epoch ms of the last action on it. 0 means nobody has opened it. */
  activeAt: number;
  /** Decisions made so far. */
  touches: number;
  /** The quote filed from this document, if any. Kept while it is being revised. */
  quoteId: string | null;
  /** Filed, and read-only until revised. */
  approved: boolean;
  /** What they wrote about the quote that is being revised, and in which messages. Gone once the next version is filed. */
  answers?: { docId: string; words: string }[];
  /** Floors in force when it was filed, so later edits do not reopen old orders. */
  floors?: FloorOverrides;
  /** The catalog it was filed from. Until it is filed, an order follows the one in use. */
  bookVersion: string;
}

export type FloorOverrides = Partial<Record<CategoryId, Partial<Record<Tier, number>>>>;

export interface OpenOrder {
  /** With its text as it was put right, if it was. */
  doc: SourceDoc;
  result: EngineResult;
  work: Work;
  ctx: OrderContext;
  order: WorkingOrder;
  readiness: Readiness;
  /** Decisions about words that are no line now, or that mean something else. */
  behind?: LineDecision[];
  /** Which lines have to be looked at again, because they read as something else than when they were decided on. */
  again?: string;
  /** Why an approved order may not be shown line for line as it was filed. */
  filedNote?: string;
}

/** An open order the way decisions are kept with it. */
export const readingOf = ({ result, ctx, work }: Pick<OpenOrder, "result" | "ctx" | "work">): Reading => ({
  lines: result.lines,
  book: ctx.book,
  customerId: ctx.customer?.id ?? null,
  added: work.added,
});

/* ------------------------------------------------------------------ */
/* Lookups and caches                                                  */
/* ------------------------------------------------------------------ */

const books = new Map([[DEMO_BOOK.version, DEMO_BOOK]]);
export const rememberBook = (book: BookIndex) => void books.set(book.version, book);
const bookFor = (work: Work, current: BookIndex) =>
  (work.approved ? books.get(work.bookVersion) : null) ?? current;

const rfqDocs = new Map<string, SourceDoc>();

/** A seed request as a document dated for this session. */
export function rfqDoc(id: string): SourceDoc | null {
  const rfq = findRfq(id);
  if (!rfq) return null;
  const doc = rfqDocs.get(id) ?? rfqToDoc(rfq, sessionStart());
  rfqDocs.set(id, doc);
  return doc;
}

const rulesByFloors = new Map<string, MarginRules>();

/** Default rules with floor edits applied. The same edits always give the same object. */
export function withFloors(floors: FloorOverrides): MarginRules {
  const key = JSON.stringify(floors);
  const known = rulesByFloors.get(key);
  if (known) return known;
  const rules = Object.fromEntries(
    Object.values(DEFAULT_MARGIN_RULES).map((rule) => [
      rule.category,
      { ...rule, floor: { ...rule.floor, ...floors[rule.category] } },
    ]),
  ) as MarginRules;
  rulesByFloors.set(key, rules);
  return rules;
}

const corrected = new WeakMap<SourceDoc, SourceDoc>();

/** The request as it is read now. The one that came in stays as it is. */
export function docAsRead(came: SourceDoc, { text = came.text }: Pick<Work, "text">): SourceDoc {
  if (text === came.text) return came;
  const last = corrected.get(came);
  const doc = last?.text === text ? last : { ...came, text };
  corrected.set(came, doc);
  return doc;
}

const resultsByRules = new WeakMap<MarginRules, Map<string, { text: string; result: EngineResult }>>();

const resultKey = (doc: SourceDoc, customerId: string | null | undefined, book: BookIndex) =>
  [book.version, doc.id, customerId === undefined ? "detect" : customerId].join("|");

/** Runs the engine once per document, account, catalog and set of floors, and again when its text was put right. */
export function resultFor(
  doc: SourceDoc,
  customerId: string | null | undefined,
  book: BookIndex,
  rules: MarginRules,
): EngineResult {
  const results = resultsByRules.get(rules) ?? new Map<string, { text: string; result: EngineResult }>();
  resultsByRules.set(rules, results);
  const key = resultKey(doc, customerId, book);
  const known = results.get(key);
  if (known?.text === doc.text) return known.result;
  const result = runEngine(
    { text: doc.text, from: doc.from, subject: doc.title, receivedAt: doc.receivedAt, customerId, rules },
    book,
  );
  results.set(key, { text: doc.text, result });
  return result;
}

/** A longer gap between two actions is someone at the counter or at lunch, and counts as this. */
const LONGEST_GAP_SECONDS = 120;

/** Attention measured from one action to the next. An order has one, and so does a morning run. */
export type Clock = Pick<Work, "seconds" | "activeAt">;

/** Adds the time since the last action, so handling time is measured rather than guessed. */
export function spend(clock: Clock, now = Date.now()): Clock {
  const gap = clock.activeAt ? Math.max(0, now - clock.activeAt) / 1000 : 0;
  return { seconds: clock.seconds + Math.min(gap, LONGEST_GAP_SECONDS), activeAt: now };
}

export const newWork = (book: BookIndex, activeAt = Date.now()): Work => ({
  decisions: {},
  seconds: 0,
  activeAt,
  touches: 0,
  quoteId: null,
  approved: false,
  bookVersion: book.version,
});

const unopenedByBook = new WeakMap<BookIndex, Work>();

/** A document nobody has touched. The same object every time, so what follows from it can be cached. */
export function unopened(book: BookIndex): Work {
  const work = unopenedByBook.get(book) ?? newWork(book, 0);
  unopenedByBook.set(book, work);
  return work;
}

/** The reading that decisions without their words were made with. Null when that catalog is not here any more. */
function readThen(doc: SourceDoc, work: Work, now: Reading, { book: current, rules }: Pick<OrderContext, "book" | "rules">): Reading | null {
  if (work.bookVersion === current.version) return now;
  const book = books.get(work.bookVersion);
  if (book) return { ...now, book, lines: resultFor(doc, work.customerId, book, rules).lines };
  // A filed order is shown by its quote, so there is nobody to ask.
  return work.approved ? now : null;
}

/** The last answer for each document, good until its work, the floors or the catalog change. */
const orders = new WeakMap<
  SourceDoc,
  { work: Work; floors: FloorOverrides; book: BookIndex; open: OpenOrder }
>();

export function assemble(
  came: SourceDoc,
  work: Work,
  currentFloors: FloorOverrides,
  currentBook: BookIndex,
): OpenOrder {
  const floors = work.floors ?? currentFloors;
  const book = bookFor(work, currentBook);
  const last = orders.get(came);
  if (last && last.work === work && last.floors === floors && last.book === book) return last.open;

  const doc = docAsRead(came, work);
  const rules = withFloors(floors);
  const read = resultFor(doc, work.customerId, book, rules);
  const customerId = work.customerId === undefined ? read.header.customerId : work.customerId;
  const { result: told, ctx } = readWith(read, work.details, { receivedAt: doc.receivedAt, rules, customerId, book });
  const reading = readingOf({ result: read, ctx, work });
  const undated = { readThen: () => readThen(doc, work, reading, ctx), length: doc.text.length, hasQuote: work.quoteId !== null };
  const { decisions, behind, again } = place(dated(work.decisions, undated), reading, work.approved);
  // What is filed stands as it was filed.
  const result = withAdded(work.approved ? told : asking(told, again), work.added, doc.text, ctx);
  const order = workingOrder(result, decisions, ctx);
  const open: OpenOrder = {
    ...{ doc, result, work: { ...work, decisions }, ctx, order, readiness: readiness(order), behind },
    ...(!work.approved && again.size > 0 && { again: sayAgain(again, result.lines) }),
  };
  orders.set(came, { work, floors, book, open });
  return open;
}

/** What the request itself says about the whole order, whatever a person has set since. */
export const headerAsRead = ({ doc, work, ctx }: Pick<OpenOrder, "doc" | "work" | "ctx">): OrderHeader =>
  resultFor(doc, work.customerId, ctx.book, ctx.rules).header;

/** The order as these details would make it, with every choice on its lines. Nothing is kept. */
export function draftOf({ doc, work, ctx }: OpenOrder, details: DetailsChange | undefined): Pick<OpenOrder, "result" | "order"> {
  const { rules, book, customer } = ctx;
  const read = resultFor(doc, work.customerId, book, rules);
  const { result: told, ctx: then } = readWith(read, details, { receivedAt: doc.receivedAt, rules, customerId: customer?.id ?? null, book });
  const result = withAdded(told, work.added, doc.text, then);
  return { result, order: workingOrder(result, work.decisions, then) };
}

/** True when the engine has already read this, so assembling it costs next to nothing. */
export function hasBeenRead(
  doc: SourceDoc,
  work: Work,
  floors: FloorOverrides,
  current: BookIndex,
): boolean {
  const known = resultsByRules.get(withFloors(work.floors ?? floors))?.get(resultKey(doc, work.customerId, bookFor(work, current)));
  return known !== undefined && known.text === docAsRead(doc, work).text;
}

/* ------------------------------------------------------------------ */
/* What was already on the desk when the demo opened                    */
/* ------------------------------------------------------------------ */

/** Quotes approved in this browser are numbered from here. */
export const FIRST_LIVE_QUOTE_NUMBER = 10432;

export const numberOf = (quoteId: string): number => Number(quoteId.slice(2));

/** The number after the highest one ever given in this browser, or known here from somewhere else. */
export const nextQuoteId = (lastNumber: number, known: string[]): string =>
  `Q-${Math.max(FIRST_LIVE_QUOTE_NUMBER - 1, lastNumber, ...known.map(numberOf)) + 1}`;

/** The first number from here on that this browser has not used. */
export function freeQuoteId(from: string, used: string[]): string {
  let number = numberOf(from);
  while (used.includes(`Q-${number}`)) number += 1;
  return `Q-${number}`;
}

export interface Seed {
  work: Work;
  quote: Quote | null;
}

const DEFAULT_FLOORS: FloorOverrides = {};
const seeds = new Map<string, Seed>();
let seedIds: Map<string, string> | null = null;

const approvedAt = (rfq: Rfq): Date =>
  new Date(receivedAt(rfq, sessionStart()).getTime() + rfq.quoted!.afterMinutes * 60_000);

/** History is numbered backwards from the first live quote, in order of approval. */
function seedQuoteId(rfq: Rfq): string {
  seedIds ??= new Map(
    RFQS.filter((r) => r.quoted)
      .sort((a, b) => approvedAt(b).getTime() - approvedAt(a).getTime())
      .map((r, i) => [r.id, `Q-${FIRST_LIVE_QUOTE_NUMBER - 1 - i}`]),
  );
  return seedIds.get(rfq.id)!;
}

/** Puts the price exceptions already on file onto the lines they are about. */
function withAsks(before: Decisions, rfq: Rfq, { doc, result, ctx }: OpenOrder): Decisions {
  const decisions = { ...before };
  for (const ask of rfq.asks ?? []) {
    const at = doc.text.indexOf(ask.text);
    const line = result.lines.find(
      (l) => at >= 0 && l.source.start < at + ask.text.length && l.source.end > at,
    );
    if (!line) continue;
    const received = Date.parse(doc.receivedAt);
    decisions[line.id] = {
      ...before[line.id],
      price: ask.price,
      exception: {
        price: ask.price,
        reason: ask.reason,
        askedBy: PERSON_BY_ID[ask.by].name,
        askedAt: new Date(received + 3 * 60_000).toISOString(),
        ...(ask.answer
          ? {
              status: ask.answer.approved ? "approved" : "declined",
              decidedBy: PERSON_BY_ID[ask.answer.by].name,
              decidedAt: new Date(received + 9 * 60_000).toISOString(),
              note: ask.answer.note,
              terms: termsOf(workingLine(line, { ...before[line.id], price: ask.price }, ctx), ctx),
            }
          : { status: "waiting" }),
      },
    };
  }
  return decisions;
}

/** What happened after approval, leaving out anything dated after this session began. */
function seededEvents(rfq: Rfq, filedAt: Date): QuoteEvent[] {
  const { by, outcome, outcomeAfterDays = 1, lostReason } = rfq.quoted!;
  const name = PERSON_BY_ID[by].name;
  const answered = new Date(filedAt);
  answered.setDate(answered.getDate() + outcomeAfterDays);
  while (isWeekend(answered)) answered.setDate(answered.getDate() + 1);
  const after = (from: Date, minutes: number) =>
    new Date(from.getTime() + minutes * 60_000).toISOString();

  const events: QuoteEvent[] = [];
  if (rfq.daysAgo > 0) events.push({ kind: "sent", at: after(filedAt, 4), by: name });
  if (outcome) {
    events.push({ kind: outcome, at: after(answered, 38), by: name, note: lostReason });
    if (outcome === "won") events.push({ kind: "released", at: after(answered, 44), by: name });
  }
  return events.filter((e) => e.at <= sessionStart().toISOString());
}

/** False while seedFor would still have to read the request. */
export function seedIsReady(rfqId: string): boolean {
  const rfq = findRfq(rfqId);
  return (!rfq?.quoted && !rfq?.asks) || seeds.has(rfqId);
}

/**
 * Work and quotes that exist before anyone touches the demo. No figure is
 * written by hand: each is worked out from the request, with what the rep put
 * right, so the ledger always agrees with the catalog and the margin rules.
 */
export function seedFor(rfqId: string): Seed | null {
  const known = seeds.get(rfqId);
  if (known) return known;
  const rfq = findRfq(rfqId);
  if (!rfq?.quoted && !rfq?.asks) return null;

  const doc = rfqDoc(rfqId)!;
  const fresh = newWork(DEMO_BOOK, Date.parse(doc.receivedAt));
  const read = assemble(doc, fresh, DEFAULT_FLOORS, DEMO_BOOK);
  const base = { ...fresh, seconds: rfq.quoted?.handlingSeconds ?? 0 };

  const asks = withAsks({}, rfq, read);
  let seed: Seed = {
    work: { ...base, decisions: kept({ decisions: asks, behind: [] }, readingOf(read)), touches: Object.keys(asks).length },
    quote: null,
  };
  if (rfq.quoted) {
    const by = PERSON_BY_ID[rfq.quoted.by].name;
    const right = correctionsFor(doc.text, rfq.expected.lines, read.result.lines, by);
    const { added } = right;
    const righted = assemble(doc, { ...base, added }, DEFAULT_FLOORS, DEMO_BOOK);
    const { result, ctx } = righted;
    const decisions = withAsks(right.decisions, rfq, righted);
    const touches = Object.keys(decisions).length + added.length;
    const asMeant: EngineResult = {
      ...result,
      lines: result.lines.map((line) =>
        right.named.has(line.id) ? { ...line, requestedPrice: right.named.get(line.id) ?? null } : line,
      ),
    };
    const signed = approveAll(asMeant, decisions, ctx);
    // Pinned, so the order shows the price on the quote and not one that was misread.
    for (const { id, price, unitPrice } of workingOrder(asMeant, signed, ctx).lines) {
      if (price && right.named.has(id)) signed[id] = { ...signed[id], price: unitPrice };
    }
    const filedAt = approvedAt(rfq);
    const quote = buildQuote(asMeant, signed, ctx, {
      id: seedQuoteId(rfq),
      revision: 1,
      doc,
      approvedAt: filedAt,
      by,
      seconds: base.seconds,
      touches: touches + 1,
    });
    quote.events.push(...seededEvents(rfq, filedAt));
    seed = {
      work: {
        ...base,
        added,
        decisions: keptAsFiled(signed, readingOf(righted), doc.text.length),
        touches: touches + 1,
        quoteId: quote.id,
        approved: true,
        floors: DEFAULT_FLOORS,
      },
      quote,
    };
  }
  seeds.set(rfqId, seed);
  return seed;
}

/** Every quote that was on file when the demo opened, newest first. */
export const seedQuotes = (): Quote[] =>
  RFQS.flatMap((rfq) => (rfq.quoted ? (seedFor(rfq.id)?.quote ?? []) : [])).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
