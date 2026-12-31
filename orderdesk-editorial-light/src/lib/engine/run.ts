import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { aboutLines, type GoodsIn } from "@/lib/engine/about-lines";
import { readAccount } from "@/lib/engine/account";
import { flagDuplicates, lineOf } from "@/lib/engine/assemble";
import { indexCatalog, type CatalogIndex } from "@/lib/engine/book-index";
import { saidOf } from "@/lib/engine/changes";
import { noSubsIn, readHeader, type HeaderRead } from "@/lib/engine/header";
import { noRequestIn } from "@/lib/engine/intent";
import { askAbout, layOutWithFiles } from "@/lib/engine/files";
import type { Section } from "@/lib/engine/layout";
import { LineFinder, type Draft } from "@/lib/engine/lines";
import { markOff, marksIn } from "@/lib/engine/marks";
import { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import type { PartHit } from "@/lib/engine/part-numbers";
import { isMentioned, pricesIn } from "@/lib/engine/prices";
import { overlaps, remarksIn, sentencesOf } from "@/lib/engine/remarks";
import { readRequest, type Request } from "@/lib/engine/request";
import { onlyRulesOut, refusedIn } from "@/lib/engine/ruled-out";
import { textRows, type TextRow } from "@/lib/engine/rows";
import { NO_GOODS } from "@/lib/engine/taking-back";
import { ownMessages } from "@/lib/engine/thread";
import { skippedAtoms } from "@/lib/engine/skips";
import { idleTail, mayBeGoods, namesProduct } from "@/lib/engine/strangers";
import { substituteFor } from "@/lib/engine/substitutes";
import { atomize, plain, type Atom } from "@/lib/engine/text";
import { Reader, type Token } from "@/lib/engine/tokens";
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

/** The pints of "2 pints pipe dope". */
const isPoured = ({ kind, means }: Token): boolean => kind === "fact" && means.some((one) => one.startsWith("@holds="));

/** Where "4 QO120" or "QO120 x 4" starts in a row that opens with a label, or null when nothing is ordered there. */
function orderStart(reader: Reader, from: number, to: number, index: CatalogIndex, loose: boolean): number | null {
  const tokens = reader.tokens(from, to).filter(({ kind }) => kind !== "skip");
  const start = tokens.findIndex((token, k) => {
    const [next, ...rest] = tokens.slice(k + 1, k + 6);
    if (!isCount(token) || loose) {
      if (!tells(token) && !isCount(token)) return false;
      const behind = tokens.slice(k, k + 12);
      const isCounted = behind.some((other) => isPoured(other) || (isCount(other) && (other.n < LONG_NUMBER || other.unit !== null || !loose)));
      // The goods first: "QO120, 6 of them", "wire nuts, red, 2 boxes".
      if (!isCount(token) && behind.slice(0, 3).some(({ kind, hits }) => kind === "part" && hits[0].sure > 90)) return loose || isCounted;
      if (loose) return isCounted && behind.slice(0, 6).some((other) => other.kind === "word" || namesGoods(other, index));
      return false;
    }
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

/** The text cut into words, with what is ours in it known for what it is. */
function withOwnWords(text: string, { ownWords }: CatalogIndex): { text: string; atoms: Atom[]; named: Map<number, PartHit[]> } {
  const atoms = atomize(text);
  const own = ownWords.read(text, atoms);
  if (!own) return { text, atoms, named: new Map() };
  const seen = atomize(own.text);
  return { text: own.text, atoms: seen, named: new Map(own.named.map(({ start, hits }) => [firstAfter(seen, start), hits])) };
}

/** The text cut into words and rows, and the messages it holds. */
export function openPage({ text: raw, from }: Pick<EngineInput, "text" | "from">, index: CatalogIndex) {
  const { text, atoms, named } = withOwnWords(plain(raw), index);
  const reader = new Reader(raw, index, skippedAtoms(text, atoms), text, atoms, named);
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

  const own = ownMessages(sections, book.ours, book.customers);
  const account = readAccount(input, sections, book.customers, own, book.ours);
  const { customer } = account;
  const today = new Date(input.receivedAt);
  const isPart = ({ start, end }: Span) =>
    reader.tokens(firstAfter(atoms, start), firstAfter(atoms, end)).some((token) => token.kind === "part" && token.next - token.at > 1 && token.hits[0].sure > 90);
  const orderIn = ({ start, end }: Span, loose: boolean) => orderStart(reader, firstAfter(atoms, start), firstAfter(atoms, end), index, loose);
  const page = { raw, text, today, isPart, orderIn };
  const headers = new Map(sections.map((section) => [section, readHeader(page, section.request)]));
  const claimed = new Uint8Array(atoms.length);
  const claim = ({ start, end }: Span) => {
    for (let at = firstAfter(atoms, start); at < atoms.length && atoms[at].start < end; at++) claimed[at] = 1;
  };
  for (const { claims } of headers.values()) claims.forEach(claim);
  const goodsIn: GoodsIn = ({ start, end }) => {
    const said = reader.tokens(firstAfter(atoms, start), firstAfter(atoms, end));
    if (said.some((token) => token.unit === null && namesGoods(token, index))) return "named";
    return said.some((token) => tells(token) || (token.kind === "number" && token.n > 9)) ? "number" : null;
  };
  const about = new Map(sections.map((section) => [section, aboutLines(text, sentencesOf(text, section.request), goodsIn)]));
  const settled = [...about.values()].flat().filter(({ loose }) => !loose);
  settled.forEach(claim);
  const turnedDown = sections.flatMap((section) => marksIn(raw, section.request)).filter((mark) => !settled.some((one) => overlaps(one, mark)));
  for (const { start, end, struck } of turnedDown) {
    // "~~4~~ 6 QO130": a count alone is struck for good. Goods are read, and shown as taken off.
    const holdsGoods = struck && reader.tokens(firstAfter(atoms, struck.start), firstAfter(atoms, struck.end)).some((token) => namesGoods(token, index));
    if (struck && holdsGoods) [{ start, end: struck.start }, { start: struck.end, end }].forEach(claim);
    else claim({ start, end });
  }

  const matcher = new Matcher(index, new Set(Object.keys(customer?.lastPaid ?? {})));
  const finder = new LineFinder(text, reader, index, matcher, (at) => claimed[at] === 1);
  const nothing = asksNothing(sections, customer !== null);
  const { drafts: found, ignored, read, open, ofLines, exact, held, beside } = nothing
    ? { ...nothing, beside: [] }
    : askAbout(readRequest(sections, finder, matcher, reader, own, book.ours, about), unread, finder, reader);

  const strict = restrictions(read.flatMap((section) => section.request), found, reader, index, settled);
  exact.forEach((draft) => strict.lines.add(draft));
  const drafts = found.filter((draft) => !strict.talk.has(draft));
  markOff(drafts, turnedDown, atoms, raw);

  const subject = drafts.length > 0 || read.length > 0 ? readSubject(input.subject ?? sections[0]?.subject, today) : null;
  const told = [...read.map((section) => headers.get(section)!), subject].filter((h) => h !== null);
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
  flagDuplicates(lines, reader.raw);
  // One question for the order, and not one for every line.
  if (held) lines.find(({ leftOff }) => !leftOff)?.issues.push({ code: "qty-unclear", severity: "check", message: held });
  marks.match = matcher.ms;
  marks.read = performance.now() - started - matcher.ms;

  const rowsRead = read.flatMap((section) => section.request).sort((a, b) => a.start - b.start);
  const fields = read.flatMap((section) => HEADER_FIELDS.flatMap((field) => headers.get(section)![field]?.span ?? []));
  // "Kyle" on the last row is who writes, and nothing to buy.
  const writer = new Set(plain(`${input.from?.name ?? ""} ${account.contact ?? ""}`).split(/[^a-z0-9]+/));
  // Nor is "price and availability".
  const goods = [...leftOver(finder, drafts, rowsRead, lines, atoms, index), ...read.flatMap((section) => headers.get(section)!.passed.filter((span) => !isOnList(span, drafts, reader, index)))]
    .filter((span) => !strict.said.some((other) => overlaps(other, span)) && !lines.some(({ leftOff }) => leftOff && overlaps(leftOff, span)))
    .filter(({ start, end }) => text.slice(start, end).split(/[^a-z0-9]+/).some((word) => word && !writer.has(word) && !NOT_GOODS.test(word)));
  const money = rowsRead.flatMap(({ from, to, text: said }) => pricesIn(atoms, reader.tokens(from, to), from, to).filter((price) => isMentioned(price, said)).map(({ used }) => ({ start: atoms[used[0]].start, end: atoms[used[1] - 1].end })));
  const remarks = [...remarksIn({ raw, text, rows: rowsRead, lines, fields, open: [...open, ...refused(finder, drafts, atoms)], ofLines, leftOver: goods, money, customers: book.customers, customer }), ...beside];

  const checked = checkLines(lines, header, input, book, index, customer, marks);
  const ms = performance.now() - started;
  return { header, lines, ignored, remarks, stages: report(checked, lines, rows.length, marks), ms };
}

const NOT_GOODS = new RegExp(`${NO_GOODS.source}|^(?:and|or|the|your|our|best|current|availability|stock|lead|please|advise)$`);

/** A sales message, or a customer who says there is nothing to order. Everything in it is set aside. */
function asksNothing([top, ...older]: Section[], known: boolean): Request | null {
  const reason = top && top.request.length > 0 ? noRequestIn([...top.request, ...top.signature].map((row) => row.text).join(" "), known) : null;
  if (!reason) return null;
  const rest = older.flatMap(({ header, body }) => [...header, ...body]);
  const ignored = [...top.aside, { ...spanOfRows(top.request), reason }, ...(rest.length > 0 ? [{ ...spanOfRows(rest), reason: "Older message in the thread" }] : [])];
  return { drafts: [], ignored: ignored.sort((a, b) => a.start - b.start), read: [], open: [], ofLines: [], exact: [], held: null };
}

/** "No 230s please" and "no wire nuts", when there are some on the list: a person has to read that. */
function refused({ unused }: LineFinder, drafts: Draft[], atoms: Atom[]): Span[] {
  const said = unused.map(({ group: { tokens } }) => ({ tokens, about: refusedIn(tokens) })).filter(({ about }) => about.length > 0);
  if (said.length === 0) return [];
  const onList = new Set(
    drafts.filter(({ leftOff }) => leftOff === null).flatMap(({ piece: { tokens, answer } }) => [...tokens.flatMap(({ value, means }) => [value, ...means]), ...(answer.match?.item.sku.mpn.match(/\d{2,}/g) ?? [])]),
  );
  return said
    .filter(({ about }) => about.every(({ value, means }) => [value, ...means].some((one) => onList.has(one))))
    .map(({ tokens }) => ({ start: atoms[tokens[0].at].start, end: atoms[tokens[tokens.length - 1].next - 1].end }));
}

/** Where goods may stand that no line speaks of. */
function leftOver({ unused }: LineFinder, drafts: Draft[], rows: TextRow[], lines: OrderLine[], atoms: Atom[], index: CatalogIndex): Span[] {
  const spanOf = (from: number, to: number): Span => ({ start: atoms[from].start, end: atoms[to - 1].end });
  const tails = drafts.flatMap(({ piece }) => {
    const tail = idleTail(piece, atoms);
    return tail ? [spanOf(...tail)] : [];
  });
  // The rows of a line, so that a thing right below one can be told from a letterhead.
  const withLine = new Set(lines.flatMap(({ source }) => rowsAt(rows, source)));
  const ordered = new Set(drafts.map(({ piece }) => piece.answer.match?.item));
  const groups = unused.flatMap(({ group: { tokens, ranges, asked }, prose, item }) => {
    // Goods they spoke of and then ordered are on their line.
    if (item && ordered.has(item)) return [];
    const [from, to] = [ranges[0]?.[0] ?? -1, ranges.at(-1)?.[1] ?? 0];
    // Goods they send back or have already are on no line. Named by their number, they are still worth a look.
    if (from < 0 || (asked === false && !tokens.some(({ kind }) => kind === "part"))) return [];
    // "In place of Eaton BR120" asks for none.
    if (onlyRulesOut(tokens, index)) return [];
    const span = spanOf(from, to);
    const [at] = rowsAt(rows, span);
    if (at === undefined || !(namesProduct(tokens, index) || mayBeGoods(tokens, { asked: asked === true, listed: !prose, beside: !rows[at].opens && withLine.has(at - 1) }))) return [];
    return [span];
  });
  return [...tails, ...groups];
}

/** "Re: QO120 x 6" over a list with the QO120 on it says nothing new. */
function isOnList({ start, end }: Span, drafts: Draft[], reader: Reader, index: CatalogIndex): boolean {
  const named = reader.tokens(firstAfter(reader.atoms, start), firstAfter(reader.atoms, end)).filter(tells);
  const items = drafts.flatMap(({ piece: { answer } }) => answer.match?.item ?? []);
  return items.some(({ names, keys, sku }) => named.every(({ kind, hits, means }) => (kind === "part" ? hits.some(({ item }) => index.items[item].sku.id === sku.id) : means.some((word) => names.has(word) || keys.has(word)))));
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

interface Restrictions {
  all: boolean;
  lines: Set<Draft>;
  /** The words for it. */
  said: Span[];
  /** "No subs on the QO230", with the QO230 on the list: spoken of, and not asked for again. */
  talk: Set<Draft>;
}

/** What "no subs" is for, up to where they go on to something else: "on the QO230", and not "and take 2 of the HOM250 off". */
const NO_SUBS_FOR =
  /^ (?:on|for) (?:the |any of the |those )?(?:(?!,? ?(?:and|but|then)? ?(?:please |pls |also |then |just )*\b(?:take|make|cancel|drop|add|send|scratch|skip|leave|change|need|want|get|ship|deliver|call|double|we|i|you|can|could|if)\b)(?:[^.;!?]|\.(?=\d))){2,60}/;

/** Who may not get a substitute: everything, or the lines that say so. `told` was said of a line by its place. */
function restrictions(rows: TextRow[], drafts: Draft[], reader: Reader, index: CatalogIndex, told: Span[]): Restrictions {
  const lines = new Set<Draft>();
  const talk = new Set<Draft>();
  const said: Span[] = [];
  let all = false;
  for (const row of rows) {
    const span = noSubsIn(row);
    if (!span || told.some((one) => overlaps(one, span))) continue;
    said.push(span);
    // "No subs please" below the last line is about all of them, and not about the row it stands under.
    const isGoods = (token: Token) => token.at >= row.from && token.at < row.to && token.kind !== "unknown" && tells(token);
    const here = drafts.filter(({ piece }) => piece.tokens.some(isGoods));
    // "No subs on the QO230. Need 4 QO230 and 2 QO120": as far as the sentence goes.
    const after = NO_SUBS_FOR.exec(row.text.slice(span.end - row.start));
    const goods = after ? reader.tokens(...atomsIn(reader, span.end, row)).filter((token) => tells(token) && reader.atoms[token.at].start < span.end + after[0].length) : [];
    const words = goods.flatMap((token) => token.means);
    const named = new Set(goods.flatMap(({ kind, hits }) => (kind === "part" ? hits.map(({ item }) => index.items[item]) : [])));
    const about = drafts.filter(({ piece: { answer } }) => answer.match && (named.has(answer.match.item) || words.some((word) => answer.match!.item.names.has(word) || answer.match!.item.keys.has(word))));
    const isTalk = ({ piece }: Draft) => piece.reading.qty === null && piece.tokens.filter((token) => tells(token) && token.kind !== "unknown").every(({ at }) => goods.some((token) => token.at === at));
    const asked = about.filter((draft) => !isTalk(draft));
    if (asked.length > 0) about.filter(isTalk).forEach((draft) => talk.add(draft));
    const only = about.length > 0 ? about : here.length === 1 ? here : null;
    if (only) only.forEach((draft) => lines.add(draft));
    else all = true;
    // "No subs on the QO230": as far as it names them.
    const end = goods.reduce((far, { next }) => Math.max(far, reader.atoms[next - 1].end), span.end);
    for (const draft of only ?? drafts) saidOf(draft, { start: span.start, end });
  }
  return { all, lines, said, talk };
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
  // A struck line gets its stand-in all the same, for the person who puts it back.
  const live = matched.filter(({ line }) => !line.leftOff);
  const stocks = live.map(({ line, sku }) => checkStock({ sku, qty: line.qty, branch, needByDays }));
  lap("stock");
  for (const { line, sku } of matched) {
    line.substitute = substituteFor({ sku, qty: line.qty, branch, needByDays, noSubs: line.noSubs }, (id) => skus.get(id));
  }
  lap("substitute");
  const rules = input.rules ?? DEFAULT_MARGIN_RULES;
  const under = live.filter(({ line, sku }) => {
    const { status } = checkPrice({ sku, qty: line.qty, tier, rules, requested: line.requestedPrice, lastPaid: customer?.lastPaid[sku.id]?.price });
    return status === "below-floor" || status === "below-cost";
  }).length;
  lap("margin");
  return {
    short: stocks.filter((stock) => stock.short > 0).length,
    transfer: stocks.filter((stock) => stock.status === "transfer").length,
    needed: stocks.filter(needsStandIn).length,
    offered: live.filter(({ line }) => line.substitute !== null).length,
    under,
    priced: live.length,
  };
}

/** One short sentence for each step, with real counts. They stand side by side in narrow columns. */
function report(checked: Checked, every: OrderLine[], rows: number, marks: Partial<Record<StageId, number>>): StageReport[] {
  const lines = every.filter(({ leftOff }) => !leftOff);
  const struck = every.length - lines.length;
  const some = (parts: [number, string][]) => parts.filter(([n]) => n > 0).map(([n, words]) => `${n} ${words}`).join(", ");
  const inBand = (...bands: OrderLine["band"][]) => lines.filter((line) => bands.includes(line.band)).length;
  const unclear = lines.filter(isUnclear).length;
  const none = "Nothing to check";
  const { priced, short, transfer, offered, needed, under } = checked;
  const everyOne = priced === 2 ? "Both" : `All ${priced}`;
  const summaries: Record<StageId, string> = {
    read: struck > 0 ? `${plural(every.length, "line")} found, ${struck} taken back` : `${lines.length === 0 ? "No lines" : plural(lines.length, "line")} found in ${plural(rows, "line")} of text`,
    match: lines.length === 0 ? "Nothing to match" : some([[inBand("high"), "sure"], [inBand("check", "low"), "to check"], [unclear, "to ask about"], [inBand("none") - unclear, "not in our catalog"]]),
    stock: priced === 0 ? none : some([[short, "short"], [transfer, "by transfer"]]) || `${priced === 1 ? "It is" : everyOne} in stock at the branch`,
    substitute: needed === 0 ? "None needed" : some([[offered, "offered"], [needed - offered, "without one"]]),
    margin: priced === 0 ? none : under > 0 ? `${under} under the floor` : priced === 1 ? "It clears the floor" : `${everyOne} clear the floor`,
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

