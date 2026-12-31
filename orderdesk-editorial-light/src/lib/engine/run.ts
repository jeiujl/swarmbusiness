import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { readAccount } from "@/lib/engine/account";
import { flagDuplicates, lineOf } from "@/lib/engine/assemble";
import { indexCatalog, type CatalogIndex } from "@/lib/engine/book-index";
import { noSubsIn, readHeader, type HeaderRead } from "@/lib/engine/header";
import { noRequestIn } from "@/lib/engine/intent";
import { askAbout, layOutWithFiles } from "@/lib/engine/files";
import type { Section } from "@/lib/engine/layout";
import { LineFinder, type Draft } from "@/lib/engine/lines";
import { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import { remarksIn } from "@/lib/engine/remarks";
import { readRequest, type Request } from "@/lib/engine/request";
import { textRows, type TextRow } from "@/lib/engine/rows";
import { skippedAtoms } from "@/lib/engine/skips";
import { idleTail, mayBeGoods } from "@/lib/engine/strangers";
import { substituteFor } from "@/lib/engine/substitutes";
import { atomize, plain, type Atom } from "@/lib/engine/text";
import { Reader } from "@/lib/engine/tokens";
import { isCount, namesGoods, spokenWords, tells } from "@/lib/engine/traits";
import { daysBetween, plural } from "@/lib/format";
import { isUnclear } from "@/lib/no-match";
import { checkPrice } from "@/lib/pricing";
import { checkStock, needsStandIn } from "@/lib/stock";
import type { Book, Customer, EngineInput, EngineResult, Extracted, OrderHeader, OrderLine, Span, StageId, StageReport } from "@/lib/types";

/** One request from text to order, step by step, each step timed. */

const HEADER_FIELDS = ["po", "job", "needBy", "rush", "shipTo"] as const;

/** A row that asks for goods by itself, whatever stands around it. Used to tell a list from a signature. */
function itemRow(row: TextRow, reader: Reader, index: CatalogIndex, counted: boolean): boolean {
  const tokens = reader.tokens(row.from, row.to);
  const goods = tokens.some((token) => namesGoods(token, index));
  if (/[a-z0-9]@[a-z][a-z0-9-]{0,40}\.[a-z]|\d{3}[ .)-]{1,2}\d{3}[ .-]\d{4}/.test(row.text)) {
    // A whole request on one row may give a phone number on the way. A card does not talk, and counts no goods.
    const asks = tokens.some((token, k) => isCount(token) && tokens[k + 1]?.kind === "part" && tokens[k + 1].hits[0].sure > 90);
    return asks || (goods && tokens.some(isCount) && spokenWords(row.text) > 4);
  }
  if (!counted && tokens.some((token) => token.kind === "part" && token.hits[0].sure > 90)) return true;
  const first = tokens.find((token) => tells(token) || isCount(token));
  return first !== undefined && isCount(first) && goods;
}

const NEEDS = /^(?:needs?|wants?|gets?|takes?|requires?|send)$/;
/** A job or a quote goes by a number at least this long, and "Job 2231 QO120" does not ask for so many. */
const LONG_NUMBER = 100;

/** Where "4 QO120" starts in a row that opens with a label, or null when nothing is counted there. */
function orderStart(reader: Reader, from: number, to: number, index: CatalogIndex, loose: boolean): number | null {
  const tokens = reader.tokens(from, to).filter(({ kind }) => kind !== "skip");
  const start = tokens.findIndex((token, k) => {
    if (!isCount(token)) return false;
    const [next, ...rest] = tokens.slice(k + 1, k + 6);
    const asked = NEEDS.test(tokens[k - 1]?.value ?? "");
    if (next?.kind === "part" && next.hits[0].sure > 90) return loose || asked || token.n < LONG_NUMBER;
    return (loose || asked) && [next, ...rest].some((other) => other && namesGoods(other, index));
  });
  return start < 0 ? null : reader.atoms[tokens[start].at].start;
}

/** What the subject line says about the order. It is not part of the text, so there is nothing to point at. */
function readSubject(subject: string | null | undefined, today: Date): HeaderRead | null {
  if (!subject) return null;
  const text = plain(subject);
  return readHeader({ raw: subject, text, today }, textRows(text, atomize(text)));
}

/** The text cut into words and rows, and the messages it holds. */
export function openPage({ text: raw, from }: Pick<EngineInput, "text" | "from">, index: CatalogIndex) {
  const text = plain(raw);
  const atoms = atomize(text);
  const reader = new Reader(raw, index, skippedAtoms(text, atoms), text, atoms);
  const rows = textRows(text, atoms);
  const isItem = (row: TextRow, counted = false) => itemRow(row, reader, index, counted);
  return { raw, text, atoms, reader, rows, ...layOutWithFiles(raw, rows, isItem, from?.name ?? null) };
}

export function run(input: EngineInput, book: Book): EngineResult {
  // Built once for a catalog and kept, so it is not part of what reading this request takes.
  const index = indexCatalog(book);
  const started = performance.now();
  const marks: Partial<Record<StageId, number>> = {};
  const { raw, text, atoms, reader, rows, sections, unread } = openPage(input, index);

  const account = readAccount(input, sections, book.customers);
  const { customer } = account;
  const today = new Date(input.receivedAt);
  const isPart = ({ start, end }: Span) =>
    reader.tokens(firstAfter(atoms, start), firstAfter(atoms, end)).some((token) => token.kind === "part" && token.next - token.at > 1 && token.hits[0].sure > 90);
  const orderIn = ({ start, end }: Span, loose: boolean) => orderStart(reader, firstAfter(atoms, start), firstAfter(atoms, end), index, loose);
  const page = { raw, text, today, isPart, orderIn };
  const headers = new Map(sections.map((section) => [section, readHeader(page, section.request)]));
  const claimed = new Uint8Array(atoms.length);
  for (const { claims } of headers.values()) {
    for (const { start, end } of claims) for (let at = firstAfter(atoms, start); at < atoms.length && atoms[at].start < end; at++) claimed[at] = 1;
  }

  const matcher = new Matcher(index, new Set(Object.keys(customer?.lastPaid ?? {})));
  const finder = new LineFinder(text, reader, index, matcher, (at) => claimed[at] === 1);
  const nothing = asksNothing(sections, customer !== null);
  const { drafts, ignored, read, beside } = nothing ? { ...nothing, beside: [] } : askAbout(readRequest(sections, finder, matcher, reader), unread, finder, reader);

  const subject = drafts.length > 0 || read.length > 0 ? readSubject(input.subject ?? sections[0]?.subject, today) : null;
  const told = [...read.map((section) => headers.get(section)!), subject].filter((h) => h !== null);
  const strict = restrictions(read.flatMap((section) => section.request), drafts, reader);
  const header: OrderHeader = {
    customerId: customer?.id ?? null,
    customerMatchedBy: account.by,
    contact: account.contact,
    ...(Object.fromEntries(HEADER_FIELDS.map((field) => [field, firstOf(told, field, raw)])) as Pick<OrderHeader, (typeof HEADER_FIELDS)[number]>),
    delivery: told.some((h) => h.delivery === "will-call") ? "will-call" : "delivery",
    noSubs: strict.all,
  };

  const position = (draft: Draft) => atoms[draft.piece.ranges[0]?.[0] ?? 0]?.start ?? 0;
  const lines = drafts
    .map((draft) => lineOf(reader, draft, "", strict.all || strict.lines.has(draft)))
    .map((line, i) => ({ line, at: Math.min(line.source.start, position(drafts[i])) }))
    .sort((a, b) => a.at - b.at || a.line.source.start - b.line.source.start)
    .map(({ line }, i) => ({ ...line, id: `L${i + 1}` }));
  flagDuplicates(lines);
  marks.match = matcher.ms;
  marks.read = performance.now() - started - matcher.ms;

  const rowsRead = read.flatMap((section) => section.request).sort((a, b) => a.start - b.start);
  const fields = read.flatMap((section) => HEADER_FIELDS.flatMap((field) => headers.get(section)![field]?.span ?? []));
  // "Kyle" on the last row is who writes, and nothing to buy.
  const writer = new Set(plain(`${input.from?.name ?? ""} ${account.contact ?? ""}`).split(/[^a-z0-9]+/));
  const goods = leftOver(finder, drafts, rowsRead, lines, atoms).filter(({ start, end }) => text.slice(start, end).split(/[^a-z0-9]+/).some((word) => word && !writer.has(word)));
  const remarks = [...remarksIn({ raw, text, rows: rowsRead, lines, fields, leftOver: goods, customers: book.customers, customer }), ...beside];

  const checked = checkLines(lines, header, input, book, index, customer, marks);
  const ms = performance.now() - started;
  return { header, lines, ignored, remarks, stages: report(checked, lines, rows.length, marks), ms };
}

/** A sales message, or a customer who says there is nothing to order. Everything in it is set aside. */
function asksNothing([top, ...older]: Section[], known: boolean): Request | null {
  const reason = top && top.request.length > 0 ? noRequestIn([...top.request, ...top.signature].map((row) => row.text).join(" "), known) : null;
  if (!reason) return null;
  const rest = older.flatMap(({ header, body }) => [...header, ...body]);
  const ignored = [...top.aside, { ...spanOfRows(top.request), reason }, ...(rest.length > 0 ? [{ ...spanOfRows(rest), reason: "Older message in the thread" }] : [])];
  return { drafts: [], ignored: ignored.sort((a, b) => a.start - b.start), read: [] };
}

/** Where goods may stand that no line speaks of. */
function leftOver({ unused }: LineFinder, drafts: Draft[], rows: TextRow[], lines: OrderLine[], atoms: Atom[]): Span[] {
  const spanOf = (from: number, to: number): Span => ({ start: atoms[from].start, end: atoms[to - 1].end });
  const tails = drafts.flatMap(({ piece }) => {
    const tail = idleTail(piece, atoms);
    return tail ? [spanOf(...tail)] : [];
  });
  // The rows of a line, so that a thing right below one can be told from a letterhead.
  const withLine = new Set(lines.flatMap(({ source }) => rowsAt(rows, source)));
  const groups = unused.flatMap(({ group: { tokens, ranges, asked }, prose }) => {
    const [from, to] = [ranges[0]?.[0] ?? -1, ranges.at(-1)?.[1] ?? 0];
    if (from < 0 || asked === false) return [];
    const span = spanOf(from, to);
    const [at] = rowsAt(rows, span);
    if (at === undefined || !mayBeGoods(tokens, { asked: asked === true, listed: !prose, beside: !rows[at].opens && withLine.has(at - 1) })) return [];
    return [span];
  });
  return [...tails, ...groups];
}

/** Positions of the rows some words stand in. */
function rowsAt(rows: TextRow[], { start, end }: Span): number[] {
  let at = firstAfter(rows, start);
  const found: number[] = [];
  while (at < rows.length && rows[at].start < end) found.push(at++);
  return found;
}

/** The first of some spans in order that ends behind a position. */
function firstAfter(spans: { end: number }[], position: number): number {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (spans[middle].end <= position) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** The newest message that says it. What stands outside the text loses its position. */
function firstOf(told: HeaderRead[], field: (typeof HEADER_FIELDS)[number], raw: string): Extracted<string> | null {
  const found = told.find((h) => h[field])?.[field];
  if (!found) return null;
  const { value, span } = found;
  const inText = span && (field === "needBy" || field === "shipTo" || raw.slice(span.start, span.end) === value);
  return { value, span: inText && told.findIndex((h) => h[field]) < told.length - 1 ? span : null };
}

/** Who may not get a substitute: everything, or the lines that say so. */
function restrictions(rows: TextRow[], drafts: Draft[], reader: Reader): { all: boolean; lines: Set<Draft> } {
  const lines = new Set<Draft>();
  let all = false;
  for (const row of rows) {
    const span = noSubsIn(row);
    if (!span) continue;
    const here = drafts.filter(({ piece }) => piece.ranges.some(([from]) => from >= row.from && from < row.to));
    const after = /^ (?:on|for) (?:the |any of the |those )?(.{2,40})/.exec(row.text.slice(span.end - row.start));
    const words = after ? reader.tokens(...atomsIn(reader, span.end, row)).filter((token) => tells(token)).flatMap((token) => token.means) : [];
    const about = words.length > 0 ? drafts.filter(({ piece }) => words.some((word) => piece.answer.match?.item.names.has(word) || piece.answer.match?.item.keys.has(word))) : [];
    if (about.length > 0) about.forEach((draft) => lines.add(draft));
    else if (here.length === 1) lines.add(here[0]);
    else all = true;
  }
  return { all, lines };
}

const atomsIn = (reader: Reader, start: number, row: TextRow): [number, number] => [Math.max(row.from, firstAfter(reader.atoms, start)), row.to];

interface Checked {
  short: number;
  transfer: number;
  offered: number;
  needed: number;
  under: number;
  priced: number;
}

/** Stock, substitutes and margin for every line, counted for the report. */
function checkLines(
  lines: OrderLine[],
  { needBy }: OrderHeader,
  input: EngineInput,
  book: Book,
  index: CatalogIndex,
  customer: Customer | null,
  marks: Partial<Record<StageId, number>>,
): Checked {
  const branch = customer?.branch ?? "RFD";
  const tier = customer?.tier ?? "counter";
  const needByDays = needBy ? daysBetween(input.receivedAt, needBy.value) : null;
  const skus = new Map(index.items.map(({ sku }) => [sku.id, sku]));
  const matched = lines.flatMap((line) => (line.match ? [{ line, sku: skus.get(line.match.skuId)! }] : []));

  let from = performance.now();
  const lap = (stage: StageId) => {
    const now = performance.now();
    marks[stage] = now - from;
    from = now;
  };
  const stocks = matched.map(({ line, sku }) => checkStock({ sku, qty: line.qty, branch, needByDays }));
  lap("stock");
  for (const { line, sku } of matched) {
    line.substitute = substituteFor({ sku, qty: line.qty, branch, needByDays, noSubs: line.noSubs }, (id) => skus.get(id));
  }
  lap("substitute");
  const rules = input.rules ?? DEFAULT_MARGIN_RULES;
  const under = matched.filter(({ line, sku }) => {
    const { status } = checkPrice({ sku, qty: line.qty, tier, rules, requested: line.requestedPrice, lastPaid: customer?.lastPaid[sku.id]?.price });
    return status === "below-floor" || status === "below-cost";
  }).length;
  lap("margin");
  return {
    short: stocks.filter((stock) => stock.short > 0).length,
    transfer: stocks.filter((stock) => stock.status === "transfer").length,
    needed: stocks.filter(needsStandIn).length,
    offered: matched.filter(({ line }) => line.substitute !== null).length,
    under,
    priced: matched.length,
  };
}

/** One short sentence for each step, with real counts. They stand side by side in narrow columns. */
function report(checked: Checked, lines: OrderLine[], rows: number, marks: Partial<Record<StageId, number>>): StageReport[] {
  const some = (parts: [number, string][]) => parts.filter(([n]) => n > 0).map(([n, words]) => `${n} ${words}`).join(", ");
  const inBand = (...bands: OrderLine["band"][]) => lines.filter((line) => bands.includes(line.band)).length;
  const unclear = lines.filter(isUnclear).length;
  const none = "Nothing to check";
  const { priced, short, transfer, offered, needed, under } = checked;
  const summaries: Record<StageId, string> = {
    read: `${lines.length === 0 ? "No lines" : plural(lines.length, "line")} found in ${plural(rows, "line")} of text`,
    match: lines.length === 0 ? "Nothing to match" : some([[inBand("high"), "sure"], [inBand("check", "low"), "to check"], [unclear, "to ask about"], [inBand("none") - unclear, "not in our catalog"]]),
    stock: priced === 0 ? none : some([[short, "short"], [transfer, "by transfer"]]) || `${priced === 1 ? "It is" : `All ${priced}`} in stock at the branch`,
    substitute: needed === 0 ? "None needed" : some([[offered, "offered"], [needed - offered, "without one"]]),
    margin: priced === 0 ? none : under > 0 ? `${under} under the floor` : priced === 1 ? "It clears the floor" : `All ${priced} clear the floor`,
  };
  return (["read", "match", "stock", "substitute", "margin"] as const).map((id) => ({ id, ms: marks[id] ?? 0, summary: summaries[id] }));
}

/** What comes back when there is nothing to read at all. */
export const nothingRead = (input: EngineInput): EngineResult => ({
  header: {
    customerId: input.customerId ?? null, customerMatchedBy: null, contact: input.from?.name ?? null,
    po: null, job: null, needBy: null, rush: null, shipTo: null, delivery: "delivery", noSubs: false,
  },
  lines: [],
  ignored: [],
  remarks: [],
  stages: report({ short: 0, transfer: 0, offered: 0, needed: 0, under: 0, priced: 0 }, [], 0, {}),
  ms: 0,
});

