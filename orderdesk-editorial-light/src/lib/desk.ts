import { PERSON_BY_ID } from "@/data/company";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import { findRfq, receivedAt, rfqToDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import {
  approveAll,
  buildQuote,
  orderContext,
  readiness,
  workingOrder,
  type Decisions,
  type OrderContext,
} from "@/lib/order";
import { sessionStart } from "@/lib/session";
import type {
  CategoryId,
  EngineResult,
  MarginRules,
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
  decisions: Decisions;
  /** Set when a person picked the account. Absent means the engine's answer stands. */
  customerId?: string | null;
  /** Person id of whoever it was handed to. Absent means the owner on the request. */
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
  /** Floors in force when it was filed, so later edits do not reopen old orders. */
  floors?: FloorOverrides;
  /** The catalog it was worked against. */
  bookVersion: string;
}

export type FloorOverrides = Partial<Record<CategoryId, Partial<Record<Tier, number>>>>;

export interface OpenOrder {
  doc: SourceDoc;
  result: EngineResult;
  work: Work;
  ctx: OrderContext;
  order: WorkingOrder;
  readiness: Readiness;
}

/* ------------------------------------------------------------------ */
/* Lookups and caches                                                  */
/* ------------------------------------------------------------------ */

const books = new Map([[DEMO_BOOK.version, DEMO_BOOK]]);
export const rememberBook = (book: BookIndex) => void books.set(book.version, book);
const bookFor = (work: Work, current: BookIndex) => books.get(work.bookVersion) ?? current;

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

const resultsByRules = new WeakMap<MarginRules, Map<string, EngineResult>>();

/** Runs the engine once per document, account, catalog and set of floors. */
export function resultFor(
  doc: SourceDoc,
  customerId: string | null | undefined,
  book: BookIndex,
  rules: MarginRules,
): EngineResult {
  const results = resultsByRules.get(rules) ?? new Map<string, EngineResult>();
  resultsByRules.set(rules, results);
  const key = [book.version, doc.id, customerId === undefined ? "detect" : customerId].join("|");
  const known = results.get(key);
  if (known) return known;
  const result = runEngine(
    { text: doc.text, from: doc.from, subject: doc.title, receivedAt: doc.receivedAt, customerId, rules },
    book,
  );
  results.set(key, result);
  return result;
}

/** A longer gap between two actions is someone at the counter or at lunch, and counts as this. */
const LONGEST_GAP_SECONDS = 120;

/** Adds the time since the last action, so handling time is measured rather than guessed. */
export function spend(work: Work, now = Date.now()): Pick<Work, "seconds" | "activeAt"> {
  const gap = work.activeAt ? Math.max(0, now - work.activeAt) / 1000 : 0;
  return { seconds: work.seconds + Math.min(gap, LONGEST_GAP_SECONDS), activeAt: now };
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

export function assemble(
  doc: SourceDoc,
  work: Work,
  floors: FloorOverrides,
  current: BookIndex,
): OpenOrder {
  const book = bookFor(work, current);
  const rules = withFloors(work.floors ?? floors);
  const result = resultFor(doc, work.customerId, book, rules);
  const customerId = work.customerId === undefined ? result.header.customerId : work.customerId;
  const ctx = orderContext(result, doc.receivedAt, rules, customerId, book);
  const order = workingOrder(result, work.decisions, ctx);
  return { doc, result, work, ctx, order, readiness: readiness(order) };
}

/* ------------------------------------------------------------------ */
/* What was already on the desk when the demo opened                    */
/* ------------------------------------------------------------------ */

/** Quotes approved in this browser are numbered from here. */
export const FIRST_LIVE_QUOTE_NUMBER = 10432;

/** The number after the highest one filed in this browser. */
export const nextQuoteId = (filed: Quote[]): string =>
  `Q-${Math.max(FIRST_LIVE_QUOTE_NUMBER - 1, ...filed.map((q) => Number(q.id.slice(2)))) + 1}`;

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
function seededDecisions(rfq: Rfq, doc: SourceDoc, result: EngineResult): Decisions {
  const decisions: Decisions = {};
  for (const ask of rfq.asks ?? []) {
    const at = doc.text.indexOf(ask.text);
    const line = result.lines.find(
      (l) => at >= 0 && l.source.start < at + ask.text.length && l.source.end > at,
    );
    if (!line) continue;
    const received = Date.parse(doc.receivedAt);
    decisions[line.id] = {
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
  const after = (minutes: number) => new Date(filedAt.getTime() + minutes * 60_000).toISOString();
  const events: QuoteEvent[] = [];
  if (rfq.daysAgo > 0) events.push({ kind: "sent", at: after(4), by: name });
  if (outcome) {
    events.push({ kind: outcome, at: after(outcomeAfterDays * 1440), by: name, note: lostReason });
    if (outcome === "won") {
      events.push({ kind: "released", at: after(outcomeAfterDays * 1440 + 6), by: name });
    }
  }
  return events.filter((e) => e.at <= sessionStart().toISOString());
}

/**
 * Work and quotes that exist before anyone touches the demo. None of it is
 * written by hand: every figure is the engine's own answer to the request, so
 * the ledger always agrees with the catalog and the margin rules.
 */
export function seedFor(rfqId: string): Seed | null {
  const known = seeds.get(rfqId);
  if (known) return known;
  const rfq = findRfq(rfqId);
  if (!rfq?.quoted && !rfq?.asks) return null;

  const doc = rfqDoc(rfqId)!;
  const base = newWork(DEMO_BOOK, Date.parse(doc.receivedAt));
  const { result, ctx } = assemble(doc, base, DEFAULT_FLOORS, DEMO_BOOK);
  const decisions = seededDecisions(rfq, doc, result);
  const touches = Object.keys(decisions).length;

  const seconds = rfq.quoted?.handlingSeconds ?? 0;

  let seed: Seed = { work: { ...base, seconds, decisions, touches }, quote: null };
  if (rfq.quoted) {
    const signed = approveAll(result, decisions, ctx);
    const filedAt = approvedAt(rfq);
    const quote = buildQuote(result, signed, ctx, {
      id: seedQuoteId(rfq),
      revision: 1,
      doc,
      approvedAt: filedAt,
      by: PERSON_BY_ID[rfq.quoted.by].name,
      seconds,
      touches: touches + 1,
    });
    quote.events.push(...seededEvents(rfq, filedAt));
    seed = {
      work: {
        ...base,
        seconds,
        decisions: signed,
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

/**
 * Reads the seed requests one at a time while the browser is idle, so the inbox
 * and the ledger are already warm when someone opens them.
 */
export function primeDesk(): () => void {
  const queue = RFQS.map((rfq) => rfq.id);
  let handle = 0;
  const later = (run: () => void) =>
    typeof requestIdleCallback === "function"
      ? requestIdleCallback(run, { timeout: 1500 })
      : window.setTimeout(run, 60);
  const next = () => {
    const id = queue.shift();
    if (!id) return;
    if (!seedFor(id)) assemble(rfqDoc(id)!, newWork(DEMO_BOOK, 0), DEFAULT_FLOORS, DEMO_BOOK);
    handle = later(next);
  };
  handle = later(next);
  return () => {
    queue.length = 0;
    if (typeof cancelIdleCallback === "function") cancelIdleCallback(handle);
    else window.clearTimeout(handle);
  };
}
