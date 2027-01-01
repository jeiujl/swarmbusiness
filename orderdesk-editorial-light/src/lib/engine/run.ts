import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { aboutLines, type About, type GoodsIn } from "@/lib/engine/about-lines";
import { readAccount } from "@/lib/engine/account";
import { GROUPS } from "@/lib/engine/amounts";
import { flagDuplicates, lineOf } from "@/lib/engine/assemble";
import { indexCatalog, type CatalogIndex } from "@/lib/engine/book-index";
import { saidOf } from "@/lib/engine/changes";
import { readHeader, type HeaderRead } from "@/lib/engine/header";
import { noRequestIn } from "@/lib/engine/intent";
import { conditionsIn } from "@/lib/engine/conditions";
import { askAbout, isInFile, layOutWithFiles, whichFile } from "@/lib/engine/files";
import type { Section } from "@/lib/engine/layout";
import { elsewhere, LineFinder, type Draft } from "@/lib/engine/lines";
import { partsOf, questionOn, secondsIn } from "@/lib/engine/list-parts";
import { markOff, marksIn } from "@/lib/engine/marks";
import { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import { isSize } from "@/lib/engine/numbers";
import { ownNamesIn, type Opens } from "@/lib/engine/own-names";
import type { PartHit } from "@/lib/engine/part-numbers";
import { placesIn } from "@/lib/engine/places";
import { isMentioned, pricesIn } from "@/lib/engine/prices";
import { noSubsIn } from "@/lib/engine/no-subs";
import { overlaps, remarksIn } from "@/lib/engine/remarks";
import { readRequest, type Request } from "@/lib/engine/request";
import { onlyRulesOut, refusedIn } from "@/lib/engine/ruled-out";
import { FIRM, GOES_ON } from "@/lib/engine/segments";
import { hangUp } from "@/lib/engine/settle-lines";
import { rowTests, thingIn } from "@/lib/engine/row-tests";
import { listedInRows, textRows, type TextRow } from "@/lib/engine/rows";
import { NO_GOODS } from "@/lib/engine/taking-back";
import { sentencesOf } from "@/lib/engine/sentences";
import { rowNumbers } from "@/lib/engine/stretches";
import { ownMessages } from "@/lib/engine/thread";
import { attentionOf, spokenTo } from "@/lib/engine/to-whom";
import { skippedAtoms } from "@/lib/engine/skips";
import { idleTail, mayBeGoods, namesProduct } from "@/lib/engine/strangers";
import { substituteFor } from "@/lib/engine/substitutes";
import { atomize, firstAfter, NEW_ROW, plain, type Atom } from "@/lib/engine/text";
import { Reader, type Token } from "@/lib/engine/tokens";
import { isCount, isPartNumber, namesGoods, tells } from "@/lib/engine/traits";
import { daysBetween, plural } from "@/lib/format";
import { isUnclear } from "@/lib/no-match";
import { checkPrice } from "@/lib/pricing";
import { checkStock, needsStandIn } from "@/lib/stock";
import type { Book, Customer, EngineInput, EngineResult, Extracted, Issue, OrderHeader, OrderLine, RemarkTopic, Span, StageId, StageReport, StockCheck } from "@/lib/types";

/** One request from text to order, step by step, each step timed. */

const HEADER_FIELDS = ["po", "job", "needBy", "rush", "shipTo"] as const;

const NEEDS = /^(?:needs?|wants?|gets?|takes?|requires?|send)$/;
/** A job or a quote goes by a number at least this long, and "Job 2231 QO120" does not ask for so many. */
const LONG_NUMBER = 100;
/** Behind "Panel 2:" goods open within so many characters, or not at all. */
const GOODS_OPEN_IN = 120;
/** "Quote: 200 QO120" is how many they want. "Quote: 2231 QO120" is the number of the quote. */
const LONGER_NUMBER = 1000;
/** How many, or how many feet and pounds. */
const isAmount = (token: Token): boolean => isCount(token) || (token.kind === "number" && token.n > 0 && (token.unit === "FT" || token.unit === "LB"));

/** The pints of "2 pints pipe dope". */
const isPoured = ({ kind, means }: Token): boolean => kind === "fact" && means.some((one) => one.startsWith("@holds="));

const isSure = (token: Token | undefined) => token?.kind === "part" && token.hits[0].sure > 90;
/** What may stand between a label and a part number: "need a couple of the". Some of these words want the part, or count it. */
const LEADS_TO = /^(?:an?|another|couple|pair|few|need|needs|want|get|send|order|add|of|the|also|plus|quote|please|pls|we|i)$/;
const WANTS_IT = /^(?:an?|another|couple|pair|few|need|needs|want|get|send|order|add)$/;

/** "3/4 emt": a size and what it is made of name the goods as well as a noun does. */
const isPipe = (tokens: Token[], k: number): boolean => tokens[k] !== undefined && isSize(tokens[k].value) && (tokens[k + 1]?.means.some((one) => one.startsWith("@material=")) ?? false);

/** Where "4 QO120" or "QO120 x 4" starts in a row that opens with a label, or null when nothing is ordered there. */
function orderStart(reader: Reader, from: number, to: number, index: CatalogIndex, loose: boolean): number | null {
  const tokens = reader.tokens(from, to).filter(({ kind }) => kind !== "skip" && kind !== "sign");
  const startOf = (k: number) => reader.atoms[tokens[k].at].start;
  const names = (k: number) => tokens[k] !== undefined && (namesGoods(tokens[k], index) || isPipe(tokens, k));
  const start = tokens.findIndex((token, k) => {
    const next = tokens.slice(k + 1, k + 6).filter(({ kind }) => kind !== "unit");
    if (!isAmount(token) || loose) {
      if (!tells(token) && !isAmount(token)) return false;
      const behind = tokens.slice(k, k + 12);
      const isBeside = (at: number) => [k + at + 1, k + at + 2].some((j) => isSure(tokens[j]) || names(j));
      const isCounted = behind.some((other, i) => isPoured(other) || (loose && other.loose) || (isAmount(other) && (other.n < LONG_NUMBER || other.unit !== null || !loose || (other.n < LONGER_NUMBER && isBeside(i)))));
      // The goods first: "QO120, 6 of them", "wire nuts, red, 2 boxes". "Project: 150 QO120" asks for some, and may not say how many.
      const isNumbered = k > 0 && isCount(tokens[k - 1]) && isSure(token);
      if (!isAmount(token) && behind.slice(0, 3).some(({ kind, hits }) => kind === "part" && hits[0].sure > 90)) return loose || isCounted || isNumbered;
      // "Needed: 1000 ft cat6": whatever it is, they want 1,000 feet of it.
      if (loose) return isCounted && (token.unit !== null || behind.slice(0, 6).some((other, i) => other.kind === "word" || names(k + i)));
      return false;
    }
    const asked = NEEDS.test(tokens[k - 1]?.value ?? "");
    if (isSure(next[0])) return loose || asked || token.n < LONG_NUMBER;
    // "2 rolls 12 thhn": nobody calls a job that.
    const isPacked = (tokens[k + 1]?.kind === "unit" && token.n < LONG_NUMBER) || (token.unit === "FT" && token.n > 9);
    return (loose || asked || isPacked) && next.some((other) => names(tokens.indexOf(other)));
  });
  if (start >= 0) return startOf(start);
  // "Job: Harlem Rd. Need a QO230"
  const part = tokens.findIndex((token, k) => k > 0 && isSure(token) && LEADS_TO.test(tokens[k - 1].value));
  let first = part;
  while (first > 1 && LEADS_TO.test(tokens[first - 1].value)) first--;
  return part > 0 && tokens.slice(first, part).some(({ value }) => WANTS_IT.test(value)) ? startOf(first) : null;
}

/** What the subject line says about the order. It is not part of the text, so there is nothing to point at. */
function readSubject(subject: string | null | undefined, today: Date): HeaderRead | null {
  if (!subject) return null;
  const text = plain(subject);
  return readHeader({ raw: subject, text, today }, textRows(text, atomize(text)));
}

/** The order in the subject of a mail: "4 QO120" in "Quote for 4 QO120". */
function inTitle(top: Section | undefined, orderIn: (span: Span, loose: boolean) => number | null): Span[] {
  const row = top?.header.find(({ text }) => SUBJECT.test(text));
  const start = row ? orderIn(row, true) : null;
  return row && start !== null ? [{ start, end: row.end }] : [];
}

/** The text cut into words, with what is ours in it known for what it is. */
function withOwnWords(text: string, { ownWords }: CatalogIndex): { text: string; atoms: Atom[]; named: Map<number, PartHit[]> } {
  const atoms = atomize(text);
  const own = ownWords.read(text, atoms);
  if (!own) return { text, atoms, named: new Map() };
  const seen = atomize(own.text);
  return { text: own.text, atoms: seen, named: new Map(own.named.map(({ start, hits }) => [firstAfter(seen, start), hits])) };
}

/**
 * The text cut into words and rows, and the messages it holds. `title` is where an
 * order starts in the subject line, when there is none below it.
 */
export function openPage({ text: raw, from }: Pick<EngineInput, "text" | "from">, index: CatalogIndex, title: number | null = null) {
  const { text, atoms, named } = withOwnWords(plain(raw), index);
  const items = listedInRows(text);
  for (const start of items) {
    const at = firstAfter(atoms, start);
    if (atoms[at] && atoms[at].gap < NEW_ROW && at > 0) atoms[at] = { ...atoms[at], gap: NEW_ROW };
  }
  const reader = new Reader(raw, index, skippedAtoms(text, atoms), text, atoms, named);
  const rows = textRows(text, atoms, items);
  const page = layOutWithFiles(raw, rows, rowTests(raw, reader, index), from?.name ?? null);
  if (title !== null) {
    const row = rows[firstAfter(rows, title)];
    const [top, ...older] = page.sections;
    const own = { ...row, start: title, from: firstAfter(atoms, title), text: text.slice(title, row.end), opens: true };
    page.sections = [{ ...top, request: [own, ...top.request.filter(({ start }) => start !== row.start)] }, ...older];
  }
  return { raw, text, atoms, reader, rows, ...page };
}

const SUBJECT = /^\W{0,3}(?:subject|asunto|re|fwd?)\s?:/;
/** With one of these below it, the subject says what they write about: "QO120 order", "When will it be here?" */
const ABOUT_IT: ReadonlySet<RemarkTopic> = new Set(["question", "earlier-order", "change", "reply"]);

export function run(input: EngineInput, book: Book): EngineResult {
  const result = readPage(input, book, null);
  if (result.lines.length > 0 || result.remarks.some(({ topic }) => ABOUT_IT.has(topic))) return result;
  // "Subject: 4 QO120 and 2 QO230", and nothing but thanks below it.
  const title = result.remarks.find(({ topic, start }) => topic === "goods" && SUBJECT.test(plain(input.text.slice(input.text.lastIndexOf("\n", start - 1) + 1, start))));
  if (!title) return result;
  const again = readPage(input, book, title.start);
  return again.lines.length > 0 ? again : result;
}

function readPage(input: EngineInput, book: Book, title: number | null): EngineResult {
  // Built once for a catalog and kept, so it is not part of what reading this request takes.
  const index = indexCatalog(book);
  const started = performance.now();
  const marks: Partial<Record<StageId, number>> = {};
  const { raw, text, atoms, reader, rows, sections, unread } = openPage(input, index, title);

  const own = ownMessages(sections, book.ours, book.customers);
  const account = readAccount(input, sections, book.customers, own, book.ours);
  const { customer } = account;
  const today = new Date(input.receivedAt);
  const isPart = ({ start, end }: Span) =>
    reader.tokens(firstAfter(atoms, start), firstAfter(atoms, end)).some((token) => token.kind === "part" && token.next - token.at > 1 && token.hits[0].sure > 90);
  const orderIn = ({ start, end }: Span, loose: boolean) => orderStart(reader, firstAfter(atoms, start), firstAfter(atoms, end), index, loose);
  const page = { raw, text, today, isPart, orderIn };
  const headers = new Map(sections.map((section) => [section, readHeader(page, section.request)]));
  const goodsIn: GoodsIn = ({ start, end }) => {
    const said = reader.tokens(firstAfter(atoms, start), firstAfter(atoms, end));
    if (said.some((token) => token.unit === null && namesGoods(token, index))) return "named";
    return said.some((token) => tells(token) || (token.kind === "number" && token.n > 9)) ? "number" : null;
  };
  /** What opens the goods behind a position: "4 QO120", "QO120", or nothing of the kind. */
  const opens: Opens = (at, end) => {
    const [first, ...rest] = reader.tokens(firstAfter(atoms, at), firstAfter(atoms, Math.min(end, at + GOODS_OPEN_IN))).filter(({ kind, value }) => kind !== "sign" && !/^(?:an?|the)$/.test(value));
    if (!first) return null;
    if (isPartNumber(first) || first.kind === "part") return "named";
    const next = rest.find(({ kind }) => kind !== "unit");
    return isCount(first) && next !== undefined && tells(next) && !/^(?:space|spaces|circuit|circuits|ckt|amp|amps)$/.test(next.value) ? "counted" : null;
  };
  const ownNames = sections.flatMap((section) => [...ownNamesIn(raw, section.request, opens), ...spokenTo(section.request, book.ours)]);
  const conditions = new Map(sections.map((section) => [section, conditionsIn(text, sentencesOf(text, section.request))]));
  const hanging = [...conditions.values()].flat();
  // "10 QO120 if you have them, otherwise skip it" is no "skip it" yet.
  const marked = sections.flatMap((section) => marksIn(raw, section.request)).filter((mark) => mark.struck || !hanging.some((one) => overlaps(one, mark)));
  const matcher = new Matcher(index, new Set(Object.keys(customer?.lastPaid ?? {})));
  const nothing = asksNothing(sections, customer !== null);
  /** Reads the list, with some sentences known to be about lines of it. */
  const readWith = (about: ReadonlyMap<Section, About[]>) => {
    const settled = [...about.values()].flat().filter(({ loose }) => !loose);
    const turnedDown = marked.filter((mark) => !settled.some((one) => overlaps(one, mark)));
    const claimed = new Uint8Array(atoms.length);
    const claim = ({ start, end }: Span) => {
      for (let at = firstAfter(atoms, start); at < atoms.length && atoms[at].start < end; at++) claimed[at] = 1;
    };
    for (const { claims } of headers.values()) claims.forEach(claim);
    settled.forEach(claim);
    ownNames.forEach(claim);
    for (const { start, end, struck } of turnedDown) {
      // "~~4~~ 6 QO130": a count alone is struck for good. Goods are read, and shown as taken off.
      const holdsGoods = struck && reader.tokens(firstAfter(atoms, struck.start), firstAfter(atoms, struck.end)).some((token) => namesGoods(token, index));
      if (struck && holdsGoods) [{ start, end: struck.start }, { start: struck.end, end }].forEach(claim);
      else claim({ start, end });
    }
    const finder = new LineFinder(text, reader, index, matcher, (at) => claimed[at] === 1);
    return { finder, settled, turnedDown, request: nothing ?? readRequest(sections, finder, matcher, reader, own, book.ours, about) };
  };
  const numbers = rowNumbers(atoms, sections.flatMap((section) => section.request));
  const about = new Map(sections.map((section) => [section, aboutLines(text, sentencesOf(text, section.request), goodsIn, numbers, rows.length)]));
  let reading = readWith(about);
  // "Swap the T5 for a TH4110" with no T5 on the list asks for a TH4110.
  if (reading.request.strangers.length > 0) {
    const strangers = new Set(reading.request.strangers);
    reading = readWith(new Map([...about].map(([section, all]) => [section, all.filter((one) => !strangers.has(one))])));
  }
  const { finder, settled, turnedDown } = reading;
  const { drafts: found, ignored, read, open, ofLines, exact, held, beside } = nothing ? { ...nothing, beside: [] } : askAbout(reading.request, unread, finder, reader);

  const strict = restrictions(read.flatMap((section) => section.request), found, reader, index, settled);
  exact.forEach((draft) => strict.lines.add(draft));
  const drafts = found.filter((draft) => !strict.talk.has(draft));
  markOff(drafts, turnedDown, atoms, raw);
  const said = nothing ? [] : read.flatMap((section) => conditions.get(section)!).filter((one) => !settled.some(({ around }) => overlaps(around, one)));
  const ofOrder = hangUp(drafts, said, goodsIn, { finder, matcher, reader });
  // "4 QO120 and wire nuts": the nuts are something else, and put nothing about the breakers in doubt.
  const tails = drafts.flatMap((draft) => {
    const tail = idleTail(draft, atoms);
    if (tail) draft.piece = finder.less(draft, tail).piece;
    return tail ? [{ start: atoms[tail[0]].start, end: atoms[tail[1] - 1].end }] : [];
  });

  // "4 QO120" and, further down, "need to be at 8.25": on an order of one line there is no doubt which one that is.
  const [only, ...others] = drafts.filter(({ leftOff }) => !leftOff);
  const isForOnly = only !== undefined && others.length === 0 && !only.piece.price && finder.strays.length === 1;
  if (isForOnly) only.piece = { ...only.piece, price: elsewhere(finder.strays[0]) };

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
  const hangs = new Map<string, NonNullable<Draft["hangs"]>>();
  const lines = drafts
    .map((draft) => ({ draft, line: lineOf(reader, draft, "", strict.all || strict.lines.has(draft)) }))
    .map(({ draft, line }) => ({ draft, line, at: Math.min(line.source.start, position(draft)) }))
    .sort((a, b) => a.at - b.at || a.line.source.start - b.line.source.start)
    .map(({ draft, line }, i) => {
      if (draft.hangs) hangs.set(`L${i + 1}`, draft.hangs);
      return { ...line, id: `L${i + 1}` };
    });
  const isSetAside = (row: TextRow) => ignored.some(({ start, end }) => start <= row.start && end >= row.end);
  const rowsRead = read.flatMap((section) => section.request).filter((row) => !isSetAside(row)).sort((a, b) => a.start - b.start);
  const parts = partsOf(rowsRead, lines, raw);
  parts.under.forEach((heading, i) => {
    if (heading) lines[i].under = heading;
  });
  flagDuplicates(lines, reader.raw);
  // One question for the order, and not one for every line.
  const file = whichFile(rowsRead, lines.map(({ source }) => source));
  const ofOrders = [held, file && `They wrote \u201c${raw.slice(file.start, file.end)}\u201d. Is everything on this order from the right file?`].filter((one) => one !== null);
  for (const message of ofOrders) lines.find(({ leftOff }) => !leftOff)?.issues.push({ code: "qty-unclear", severity: "check", message });
  marks.match = matcher.ms;
  marks.read = performance.now() - started - matcher.ms;

  const fields = read.flatMap((section) => HEADER_FIELDS.flatMap((field) => headers.get(section)![field]?.span ?? []));
  // A second PO or address is asked about on the first line below it. A second day stands in the heading, or is told.
  const seconds = secondsIn(read.map((section) => headers.get(section)!), lines).filter(({ second, line }) => {
    if (!line) return true;
    if (second.field === "needBy") return !line.under?.includes(raw.slice(second.span.start, second.span.end));
    line.issues.push({ code: "other-order", severity: "check", message: questionOn(second, header) });
    return false;
  });
  // "Kyle" on the last row is who writes, and nothing to buy.
  const writer = new Set(plain(`${input.from?.name ?? ""} ${account.contact ?? ""}`).split(/[^a-z0-9]+/));
  // Nor is "price and availability".
  const goods = [...tails, ...(nothing || title !== null ? [] : inTitle(sections[0], orderIn)).filter((span) => !isOnList(span, drafts, reader, index)), ...leftOver(raw, finder, drafts, rowsRead, lines, atoms, index), ...numbersAlone(rowsRead, [...lines.map(({ source }) => source), ...fields], atoms, index), ...read.flatMap((section) => headers.get(section)!.passed.filter((span) => !isOnList(span, drafts, reader, index)))]
    .filter((span) => !isInFile(text.slice(span.start, span.end), span, rowsRead, lines.map(({ source }) => source)))
    .filter((span) => !strict.said.some((other) => overlaps(other, span)) && !parts.rows.some((other) => overlaps(other, span)) && !lines.some(({ leftOff }) => leftOff && overlaps(leftOff, span)))
    .filter(({ start, end }) => !(SOMEBODY.test(text.slice(start, end)) && THEY_ACT.test(text.slice(end, end + 40))))
    .filter(({ start, end }) => text.slice(start, end).split(/[^a-z0-9]+/).some((word) => word && !writer.has(word) && !NOT_GOODS.test(word)));
  const money = [...finder.money, ...rowsRead.flatMap(({ from, to, text: said }) => pricesIn(atoms, reader.tokens(from, to), from, to).filter((price) => isMentioned(price, said)).map(({ used }) => ({ start: atoms[used[0]].start, end: atoms[used[1] - 1].end })))];
  const remarks = [...remarksIn({ raw, text, rows: rowsRead, lines, fields, open: [...open, ...refused(finder, drafts, atoms)], ofLines, hanging: ofOrder, delivers: [...read.flatMap((section) => headers.get(section)!.oddDays), ...attentionOf(rowsRead, book.ours, account.contact), ...seconds.flatMap(({ second }) => (second.field === "po" ? [] : [second.span]))], places: rowsRead.flatMap((row) => placesIn(row, isPart)), papers: seconds.flatMap(({ second }) => (second.field === "po" ? [second.span] : [])), leftOver: goods, money, strays: isForOnly ? [] : finder.strays.map(({ used }) => ({ start: atoms[used[0]].start, end: atoms[used[1] - 1].end })), customers: book.customers, customer }), ...beside];

  const checked = checkLines(lines, header, input, book, index, customer, marks, hangs);
  const ms = performance.now() - started;
  return { header, lines, ignored, remarks, stages: report(checked, lines, rows.length, marks), ms };
}

/** "Tony will be by", "Beto and Mike are coming": people do things, and goods don't. */
const SOMEBODY = /^[a-z]{2,12}(?: (?:and|or) [a-z]{2,12}| [a-z]{2,12})?$/;
const THEY_ACT = /^(?:'?ll| will| can| is| are|'s) (?:be (?:by|there|here|in|over)|pick|come|coming|grab|get|getting|swing|stop|drive|driving|run|bring|send|call|meet|sign|picking|on (?:his|her|their) way)\b/;

const NOT_GOODS = new RegExp(`${NO_GOODS.source}|^(?:and|or|the|your|our|best|current|availability|stock|lead|please|advise)$`);

/** A sales message, or a customer who says there is nothing to order. Everything in it is set aside. */
function asksNothing([top, ...older]: Section[], known: boolean): Request | null {
  const reason = top && top.request.length > 0 ? noRequestIn([...top.request, ...top.signature].map((row) => row.text).join(" "), known) : null;
  if (!reason) return null;
  const rest = older.flatMap(({ header, body }) => [...header, ...body]);
  const ignored = [...top.aside, { ...spanOfRows(top.request), reason }, ...(rest.length > 0 ? [{ ...spanOfRows(rest), reason: "Older message in the thread" }] : [])];
  return { drafts: [], ignored: ignored.sort((a, b) => a.start - b.start), read: [], open: [], strangers: [], ofLines: [], exact: [], held: null };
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
function leftOver(raw: string, { unused }: LineFinder, drafts: Draft[], rows: TextRow[], lines: OrderLine[], atoms: Atom[], index: CatalogIndex): Span[] {
  const spanOf = (from: number, to: number): Span => ({ start: atoms[from].start, end: atoms[to - 1].end });
  // The rows of a line, so that a thing right below one can be told from a letterhead.
  const withLine = new Set(lines.flatMap(({ source }) => rowsAt(rows, source)));
  const ordered = new Set(drafts.map(({ piece }) => piece.answer.match?.item));
  return unused.flatMap(({ group: { tokens, ranges, asked, names, counts }, prose, item }) => {
    // Goods they spoke of and then ordered are on their line.
    if (item && ordered.has(item)) return [];
    const [from, to] = [ranges[0]?.[0] ?? -1, ranges.at(-1)?.[1] ?? 0];
    // Goods they send back or have already are on no line. Counted or named by their number, they are still worth a look.
    const isCounted = names && counts >= FIRM && !tokens.some(({ value }) => GROUPS.has(value));
    if (from < 0 || (asked === false && !isCounted && !tokens.some(({ kind }) => kind === "part"))) return [];
    // "In place of Eaton BR120" asks for none.
    if (onlyRulesOut(tokens, index)) return [];
    const span = spanOf(from, to);
    const [at] = rowsAt(rows, span);
    const thing = (some: Token[]) => thingIn(some, raw.slice(atoms[some[0].at].start, atoms[some[some.length - 1].next - 1].end), index);
    if (at === undefined || !(namesProduct(tokens, index) || mayBeGoods(tokens, { asked: asked === true, listed: !prose, beside: !rows[at].opens && withLine.has(at - 1), added: GOES_ON.has(atoms[from - 1]?.text), thing }))) return [];
    return [span];
  });
}

/** "2123" and nothing else on a row may be the connector, and may be a room. "10 ea 35" may be the tape of that number. */
function numbersAlone(rows: TextRow[], known: Span[], atoms: Atom[], { parts }: CatalogIndex): Span[] {
  const isOurs = ({ text }: Atom) => /^\d{2,4}$/.test(text) && parts.has(text);
  const mayBeOurs = (said: Atom[]) => {
    if (said.length === 1) return said[0].text.length > 2 && isOurs(said[0]);
    return said.length < 6 && said.filter(({ kind }) => kind === "number").length === 2 && said.some(isOurs) && said.some(({ text }) => COUNTS_PIECES.test(text)) && said.every(({ kind, text }) => kind === "number" || COUNTS_PIECES.test(text) || /^(?:[-x,:.()#]|of)$/.test(text));
  };
  return rows
    .filter(({ from, to }) => mayBeOurs(atoms.slice(from, Math.min(to, from + 7))))
    .map(({ from, to }) => ({ start: atoms[from].start, end: atoms[to - 1].end }))
    .filter((span) => !known.some((one) => overlaps(one, span)));
}

const COUNTS_PIECES = /^(?:ea|each|pcs?|pieces?|qty|quantity)$/;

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
    const span = noSubsIn(row, reader);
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

/** What comes of "only if you have them", and what a person has to settle. */
function answerTo({ words, onStock }: NonNullable<Draft["hangs"]>, { status }: StockCheck): Issue {
  if (!onStock) return { code: "qty-unclear", severity: "check", message: `${words} Is this line right as it stands?` };
  const isHere = status === "in-stock";
  return { code: "qty-unclear", severity: isHere ? "info" : "check", message: isHere ? `${words} We have it at the branch.` : `${words} It is not all at the branch. Do they still want it?` };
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
  hangs: ReadonlyMap<string, NonNullable<Draft["hangs"]>>,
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
  live.forEach(({ line }, i) => {
    const hung = hangs.get(line.id);
    if (hung) line.issues.push(answerTo(hung, stocks[i]));
  });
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

