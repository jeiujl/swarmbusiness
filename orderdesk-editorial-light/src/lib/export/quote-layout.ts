import type { QuoteSheet, SheetLine } from "@/lib/export/quote-sheet";
import { textWidth, wrapText } from "@/lib/export/text-fit";

/**
 * Lays a quote out on US Letter: where each line breaks and which page each row
 * is on. The PDF, the HTML file and the sheet on screen all draw these pages,
 * so what a rep sees is what the contractor prints. All measures are points.
 */

export const PAGE = {
  width: 612,
  height: 792,
  top: 36,
  bottom: 28,
  side: 45,
  /** Kept free on every page, in case a renderer rounds up. */
  slack: 8,
} as const;

export const CONTENT = PAGE.width - 2 * PAGE.side;

/** Column widths of the table. They add up to CONTENT. */
export const COLUMN = {
  position: 20,
  item: 228,
  availability: 110,
  qty: 34,
  uom: 28,
  price: 48,
  extended: 54,
  /** Between a quantity and its unit, inside the unit column. */
  uomGap: 5,
} as const;

/** Space between a text column and the next one. */
export const GUTTER = 8;

export const TEXT = { size: 9, line: 12, strong: 9.75 } as const;
export const ROW = { pad: 5, rule: 0.75 } as const;

export const LETTERHEAD = { name: 20, logo: 42, gap: 10, rule: 1.5 } as const;
export const PARTY = { label: 13, gap: 12 } as const;
export const STRIP = { padX: 7, padY: 4.5, gap: 12 } as const;
export const TABLE_HEAD = 20;
export const RUNNING_HEAD = 30;
export const FOOTER = 24;

/** The block under the table: notes on the left, totals on the right. */
export const CLOSING = {
  gap: 9,
  notes: 286,
  noteGap: 3,
  totals: 196,
  totalsLine: 14,
  totalGap: 3,
  totalLine: 22,
} as const;

/** Where the customer signs. */
export const SIGN = {
  height: 42,
  gap: 12,
  boxes: [
    { label: "Accepted by", width: CONTENT - 280 },
    { label: "PO number", width: 160 },
    { label: "Date", width: 120 },
  ],
} as const;

/** Items asked for and not quoted. */
export const SKIPPED = {
  text: COLUMN.item - GUTTER,
  reason: CONTENT - COLUMN.position - COLUMN.item,
  heading: 21,
} as const;

export interface LineRow {
  kind: "line";
  line: SheetLine;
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

export interface QuotePage {
  number: number;
  of: number;
  rows: QuoteRow[];
  /** Totals, notes and the signature strip. Only the last page has them. */
  closing: boolean;
}

export interface LaidQuote {
  pages: QuotePage[];
  parties: { label: string; lines: string[] }[];
  facts: { label: string; value: string[]; width: number }[];
  toOrder: string[];
  notes: string[][];
}

const NOTE_WIDTH = COLUMN.item + COLUMN.availability - GUTTER;
export const PARTY_WIDTH = CONTENT / 3;

function lineRow(line: SheetLine): LineRow {
  const width = COLUMN.item - GUTTER;
  const mpn = wrapText(line.mpn, width, TEXT.strong, 600);
  const beside =
    mpn.length === 1 &&
    textWidth(line.mpn, TEXT.strong, 600) + 8 + textWidth(line.brand, TEXT.size) <= width;
  const brand = beside ? [line.brand] : wrapText(line.brand, width, TEXT.size);
  const description = wrapText(line.description, width, TEXT.size);
  const availability = wrapText(line.availability, COLUMN.availability - GUTTER, TEXT.size);
  const note = line.note ? wrapText(line.note, NOTE_WIDTH, TEXT.size) : [];
  const item = mpn.length + (beside ? 0 : brand.length) + description.length;
  return {
    kind: "line",
    line,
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

function skippedRows(notQuoted: QuoteSheet["notQuoted"]): SkippedRow[] {
  return notQuoted.map(({ text, reason }, i) => {
    const words = wrapText(text, SKIPPED.text, TEXT.size);
    const why = wrapText(reason, SKIPPED.reason, TEXT.size);
    return {
      kind: "skipped",
      text: words,
      reason: why,
      heading: i === 0 ? "Not on this quote" : null,
      height: Math.max(words.length, why.length) * TEXT.line + 2 * ROW.pad + ROW.rule,
    };
  });
}

const heightOf = (row: QuoteRow) =>
  row.height + (row.kind === "skipped" && row.heading ? SKIPPED.heading : 0);

/** Gives each fact room for its words: long job names get more, short ones never less than a box. */
function strip(facts: QuoteSheet["facts"]): LaidQuote["facts"] {
  const wanted = facts.map(({ label, value }) =>
    Math.max(
      66,
      2 * STRIP.padX + 2 + Math.max(textWidth(label, TEXT.size), Math.min(170, textWidth(value, TEXT.strong, 600))),
    ),
  );
  const spare = CONTENT - wanted.reduce((sum, w) => sum + w, 0);
  const total = CONTENT - spare;
  return facts.map(({ label, value }, i) => {
    const width = wanted[i] + (spare * wanted[i]) / total;
    return { label, width, value: wrapText(value, width - 2 * STRIP.padX - 1, TEXT.strong, 600) };
  });
}

export function layoutQuote(sheet: QuoteSheet): LaidQuote {
  const parties = sheet.parties.map(({ label, lines }) => ({
    label,
    lines: lines.flatMap((line) => wrapText(line, PARTY_WIDTH - 14, TEXT.size)),
  }));
  const facts = strip(sheet.facts);
  const toOrder = wrapText(sheet.toOrder, CLOSING.notes, TEXT.size);
  const notes = sheet.notes.map((note) => wrapText(note, CLOSING.notes, TEXT.size));

  const usable = PAGE.height - PAGE.top - PAGE.bottom - FOOTER - PAGE.slack;
  const letterhead =
    (sheet.seller.logo ? LETTERHEAD.logo + TEXT.line * 2 : LETTERHEAD.name + TEXT.line * 3) +
    2 * LETTERHEAD.gap;
  const opening =
    letterhead +
    PARTY.label +
    Math.max(...parties.map((p) => p.lines.length)) * TEXT.line +
    PARTY.gap +
    Math.max(...facts.map((f) => f.value.length)) * TEXT.line +
    TEXT.line +
    2 * STRIP.padY +
    STRIP.gap;
  const firstRoom = usable - opening - TABLE_HEAD;
  const nextRoom = usable - RUNNING_HEAD - TABLE_HEAD;

  const noteLines = toOrder.length + notes.flat().length;
  const closing =
    CLOSING.gap +
    Math.max(
      noteLines * TEXT.line + notes.length * CLOSING.noteGap,
      sheet.totals.length * CLOSING.totalsLine + CLOSING.totalGap + CLOSING.totalLine,
    ) +
    SIGN.gap +
    SIGN.height;

  const pages: QuoteRow[][] = [[]];
  let room = firstRoom;
  const put = (row: QuoteRow) => {
    pages.at(-1)!.push(row);
    room -= heightOf(row);
  };
  const turn = (rows: QuoteRow[]) => {
    pages.push([]);
    room = nextRoom;
    const [first, ...rest] = rows;
    put(
      first.kind === "skipped" && !first.heading
        ? { ...first, heading: "Not on this quote, continued" }
        : first,
    );
    rest.forEach(put);
  };

  for (const row of [...sheet.lines.map(lineRow), ...skippedRows(sheet.notQuoted)]) {
    if (heightOf(row) > room && pages.at(-1)!.length > 0) turn([row]);
    else put(row);
  }

  // Totals never stand alone: they take the last two rows with them to a new page.
  const last = pages.at(-1)!;
  if (closing > room && last.length > 1) turn(last.splice(-Math.min(2, last.length - 1)));

  return {
    parties,
    facts,
    toOrder,
    notes,
    pages: pages.map((rows, i) => ({
      number: i + 1,
      of: pages.length,
      rows,
      closing: i === pages.length - 1,
    })),
  };
}
