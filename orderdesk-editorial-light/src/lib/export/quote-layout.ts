import {
  CLOSING,
  COLUMN,
  CONTENT,
  FOOTER,
  GUTTER,
  LETTERHEAD,
  PAGE,
  PARTY,
  ROW,
  ROW_HEADING,
  RUNNING_HEAD,
  SIGN,
  STRIP,
  TABLE_HEAD,
  TEXT,
  type Columns,
} from "@/lib/export/quote-measures";
import { pageLabel, type QuoteSheet, type SheetLine } from "@/lib/export/quote-sheet";
import { figuresWidth, oneLine, textWidth, wrapText } from "@/lib/export/text-fit";

/**
 * Lays a quote out on US Letter: where each line breaks and which page each row
 * is on. The PDF, the HTML file and the sheet on screen all draw these pages,
 * so what a rep sees is what the contractor prints.
 */

export interface LineRow {
  kind: "line";
  line: SheetLine;
  /** The customer's own heading, where it starts and again on top of the next page. It never stands without a line. */
  heading: string | null;
  /** The part number, broken only when it is wider than its column. */
  mpn: string[];
  /** True when the maker's name fits beside the part number. */
  brandBeside: boolean;
  brand: string[];
  description: string[];
  availability: string[];
  note: string[];
  height: number;
}

/** Something they asked for that is not on the quote. */
export interface SkippedRow {
  kind: "skipped";
  text: string[];
  reason: string[];
  /** Opens the group, or picks it up again on a new page. */
  heading: "Not on this quote" | "Not on this quote, continued" | null;
  height: number;
}

export type QuoteRow = LineRow | SkippedRow;

/** What stands at either end of one line. */
interface Ends {
  left: string;
  right: string;
}

export interface Box {
  label: string;
  value: string[];
  width: number;
}

export interface QuotePage {
  number: number;
  of: number;
  rows: QuoteRow[];
  /** Totals, notes and the signature strip. Only the last page has them. */
  closing: boolean;
  foot: Ends;
}

export interface LaidQuote {
  pages: QuotePage[];
  columns: Columns;
  /** Each text of the letterhead with the lines it takes. The last ones are the phone and the email. */
  seller: { name: string[]; under: string[][]; reach: string[] };
  /** As in the sheet, with the lines each text takes. */
  parties: string[][][];
  facts: Box[];
  toOrder: string[];
  notes: string[][];
  sign: Box[];
  /** Over every page after the first. */
  running: Ends;
}

/** Between two numbers side by side, or a unit and a price. */
const NUMBER_GAP = 4;
/** Between the two ends of a line. */
const ENDS_GAP = 16;

const inOneLine = (text: string) => textWidth(text, TEXT.size);

/** The narrowest column a text stands in with two lines. */
function inTwoLines(text: string): number {
  const words = text.split(" ");
  const part = (from: number, to?: number) => inOneLine(words.slice(from, to).join(" "));
  return Math.min(...words.map((_, at) => Math.max(part(0, at), part(at))));
}

/**
 * Descriptions are the longest texts, so the item gets all the room the rest
 * does not need. A number is never cut or run into the next one.
 */
function columnsFor(lines: SheetLine[], widthOf: (availability: string) => number): Columns {
  const need = (pick: (line: SheetLine) => string, usual: number, gap: number) =>
    Math.max(usual, ...lines.map((line) => figuresWidth(pick(line), TEXT.size) + gap));
  const texts = ["Availability", ...lines.map((line) => line.availability)];
  const beside = {
    ...COLUMN,
    availability: Math.min(COLUMN.availability, Math.max(...texts.map(widthOf)) + GUTTER + 1),
    qty: need((line) => line.qty, COLUMN.qty, 0),
    price: need((line) => line.price + "0".repeat(line.priceTail), COLUMN.price, NUMBER_GAP),
    extended: need((line) => line.extended, COLUMN.extended, NUMBER_GAP),
  };
  const taken = Object.values(beside).reduce((sum, width) => sum + width, 0);
  return { ...beside, item: CONTENT - taken };
}

function lineRow(line: SheetLine, columns: Columns): LineRow {
  const width = columns.item - GUTTER;
  const mpn = wrapText(line.mpn, width, TEXT.strong, 600);
  const beside =
    mpn.length === 1 &&
    textWidth(line.mpn, TEXT.strong, 600) + 8 + textWidth(line.brand, TEXT.size) <= width;
  const brand = beside ? [line.brand] : wrapText(line.brand, width, TEXT.size);
  const description = wrapText(line.description, width, TEXT.size);
  const availability = wrapText(line.availability, columns.availability - GUTTER, TEXT.size);
  const note = line.note ? wrapText(line.note, width + columns.availability, TEXT.size) : [];
  const item = mpn.length + (beside ? 0 : brand.length) + description.length;
  return {
    kind: "line",
    line,
    heading: line.heading && onOneRow(line.heading),
    mpn,
    brandBeside: beside,
    brand,
    description,
    availability,
    note,
    height:
      (Math.max(item, availability.length) + note.length) * TEXT.line + 2 * ROW.pad + ROW.rule,
  };
}

function skippedRows(notQuoted: QuoteSheet["notQuoted"], columns: Columns): SkippedRow[] {
  return notQuoted.map(({ text, reason }, i) => {
    const words = wrapText(text, columns.item - GUTTER, TEXT.size);
    const why = wrapText(reason, CONTENT - columns.position - columns.item, TEXT.size);
    return {
      kind: "skipped",
      text: words,
      reason: why,
      heading: i === 0 ? "Not on this quote" : null,
      height: Math.max(words.length, why.length) * TEXT.line + 2 * ROW.pad + ROW.rule,
    };
  });
}

const onOneRow = (heading: string) => oneLine(heading, CONTENT, TEXT.size, 600);

const heightOf = (row: QuoteRow) => row.height + (row.heading ? ROW_HEADING : 0);

/** The first row of a page says what it belongs to, also where its heading stands on the page before. */
function openingPage(row: QuoteRow): QuoteRow {
  if (row.heading) return row;
  if (row.kind === "skipped") return { ...row, heading: "Not on this quote, continued" };
  return row.line.under ? { ...row, heading: onOneRow(`${row.line.under}, continued`) } : row;
}

const most = (lists: unknown[][]) => Math.max(...lists.map((list) => list.length));

function letterhead({ name, under, phone, email }: QuoteSheet["seller"]): LaidQuote["seller"] {
  const wrapped = (text: string) => wrapText(text, LETTERHEAD.seller, TEXT.size);
  const reach = [phone, email].filter(Boolean);
  return {
    name: wrapText(name, LETTERHEAD.seller, TEXT.title, 600),
    under: under.map(wrapped),
    reach:
      wrapped(reach.join("    ")).length === 1 ? [reach.join("    ")] : reach.flatMap(wrapped),
  };
}

const boxRoom = (width: number) => width - 2 * STRIP.padX - 1;

/** Short facts get the room they need. Long ones share the rest and take more lines. */
function strip(facts: QuoteSheet["facts"]): Box[] {
  const wanted = facts.map(({ label, value }) =>
    Math.max(
      66,
      2 * STRIP.padX + 2 + Math.max(textWidth(label, TEXT.size), textWidth(value, TEXT.strong, 600)),
    ),
  );
  const widths: number[] = [];
  let room: number = CONTENT;
  const shortestFirst = wanted.map((_, at) => at).sort((a, b) => wanted[a] - wanted[b]);
  shortestFirst.forEach((at, i) => {
    widths[at] = Math.min(wanted[at], room / (facts.length - i));
    room -= widths[at];
  });
  const stretch = CONTENT / (CONTENT - room);
  return facts.map(({ label, value }, at) => {
    const width = widths[at] * stretch;
    return { label, width, value: wrapText(value, boxRoom(width), TEXT.strong, 600) };
  });
}

/** Where the customer signs. A long PO number makes its box wider, and then takes two lines. */
function signature(po: string | null): Box[] {
  const words = po ?? "";
  const needs = textWidth(words, TEXT.strong, 600) + 2 * STRIP.padX + 2;
  const width = Math.min(SIGN.widestPo, Math.max(SIGN.po, needs));
  const [first, ...rest] = words ? wrapText(words, boxRoom(width), TEXT.strong, 600) : [];
  const second = rest.length > 0 ? [oneLine(rest.join(""), boxRoom(width) - 1, TEXT.strong, 600)] : [];
  return [
    { label: "Accepted by", width: CONTENT - width - SIGN.date, value: [] },
    { label: "PO number", width, value: first ? [first, ...second] : [] },
    { label: "Date", width: SIGN.date, value: [] },
  ];
}

function runningHead({ seller, title, parties }: QuoteSheet): Ends {
  const left = oneLine(seller.name, CONTENT * 0.4, TEXT.size);
  const about = (name: string) => `${title} for ${name}, continued`;
  const room = CONTENT - ENDS_GAP - textWidth(left + about(""), TEXT.size);
  return { left, right: about(oneLine(parties[0].lines[0], room, TEXT.size)) };
}

function footer(sheet: QuoteSheet, number: number, of: number): Ends {
  const right = pageLabel(sheet, number, of);
  const room = CONTENT - ENDS_GAP - textWidth(right, TEXT.size);
  return { left: oneLine(sheet.seller.name, room, TEXT.size), right };
}

/** Shares the rows out over pages. The totals never stand alone: two rows go with them. */
function paginate(rows: QuoteRow[], firstRoom: number, nextRoom: number, closing: number): QuoteRow[][] {
  const pages: QuoteRow[][] = [[]];
  let room = firstRoom;
  const put = (row: QuoteRow) => {
    pages.at(-1)!.push(row);
    room -= heightOf(row);
  };
  const turn = ([first, ...rest]: QuoteRow[]) => {
    pages.push([]);
    room = nextRoom;
    put(openingPage(first));
    rest.forEach(put);
  };

  for (const row of rows) {
    if (heightOf(row) > room && pages.at(-1)!.length > 0) turn([row]);
    else put(row);
  }
  const last = pages.at(-1)!;
  if (closing > room && last.length > 1) turn(last.splice(-Math.min(2, last.length - 1)));
  return pages;
}

export function layoutQuote(sheet: QuoteSheet): LaidQuote {
  const seller = letterhead(sheet.seller);
  const parties = sheet.parties.map(({ lines }) =>
    lines.map((line, i) => wrapText(line, PARTY.width - 14, TEXT.size, i === 0 ? 600 : 400)),
  );
  const facts = strip(sheet.facts);
  const toOrder = wrapText(sheet.toOrder, CLOSING.notes, TEXT.size, 600);
  const notes = sheet.notes.map((note) => wrapText(note, CLOSING.notes, TEXT.size));

  const head = Math.max(
    LETTERHEAD.name + TEXT.line * (sheet.revision ? 3 : 2),
    (sheet.seller.logo ? LETTERHEAD.logo : seller.name.length * LETTERHEAD.name) +
      (seller.under.flat().length + seller.reach.length) * TEXT.line,
  );
  const opening =
    head +
    2 * LETTERHEAD.gap +
    PARTY.label +
    most(parties.map((lines) => lines.flat())) * TEXT.line +
    PARTY.gap +
    (1 + most(facts.map((fact) => fact.value))) * TEXT.line +
    2 * STRIP.padY +
    STRIP.gap;
  const closing =
    CLOSING.gap +
    Math.max(
      (toOrder.length + notes.flat().length) * TEXT.line + notes.length * CLOSING.noteGap,
      sheet.totals.length * CLOSING.totalsLine + CLOSING.totalGap + CLOSING.totalLine,
    ) +
    SIGN.gap +
    SIGN.height;

  const usable = PAGE.height - PAGE.top - PAGE.bottom - FOOTER - PAGE.slack - TABLE_HEAD;
  const lay = (columns: Columns) => {
    const rows = [
      ...sheet.lines.map((line) => lineRow(line, columns)),
      ...skippedRows(sheet.notQuoted, columns),
    ];
    return { columns, pages: paginate(rows, usable - opening, usable - RUNNING_HEAD, closing) };
  };
  const usual = lay(columnsFor(sheet.lines, inOneLine));
  // Two lines of availability are harder to read, so they have to spare the customer a page.
  const tight = usual.pages.length > 1 ? lay(columnsFor(sheet.lines, inTwoLines)) : usual;
  const { columns, pages } = tight.pages.length < usual.pages.length ? tight : usual;
  return {
    columns,
    seller,
    parties,
    facts,
    toOrder,
    notes,
    sign: signature(sheet.po),
    running: runningHead(sheet),
    pages: pages.map((rows, i) => ({
      number: i + 1,
      of: pages.length,
      rows,
      closing: i === pages.length - 1,
      foot: footer(sheet, i + 1, pages.length),
    })),
  };
}
