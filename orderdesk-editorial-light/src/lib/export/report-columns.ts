import { piecesOf } from "@/lib/export/html";
import type { Cell, Table } from "@/lib/export/report-model";
import { textWidth, type Weight } from "@/lib/export/text-fit";

/**
 * How wide each column of a report's table is. The shares it was given decide,
 * until a number would have to break in two: that column gets what it needs
 * and the others share the rest.
 */

/** A Letter page at 96 dots to the inch, and the margins it is printed with. */
export const SHEET = { width: 816, side: 60, between: 40 } as const;

/** As in report-css.ts. The PDF sets its tables a little looser, so what fits here fits there. */
const TYPE = { size: 13, under: 12, gap: 12 } as const;

const WHOLE = SHEET.width - 2 * SHEET.side;
const HALF = (WHOLE - SHEET.between) / 2;

/** Digits in a column of numbers are all as wide as the widest one. */
const DIGIT = 0.7;

function numberWidth(text: string, size: number, weight: Weight): number {
  const digits = text.match(/[\d$]/g)?.length ?? 0;
  return textWidth(text.replace(/[\d$]/g, ""), size, weight) + digits * DIGIT * size;
}

/** The widest piece that cannot be broken across lines. */
const longestPiece = (text: string, size: number): number =>
  Math.max(0, ...text.split(/\s+/).flatMap(piecesOf).map((piece) => textWidth(piece, size)));

const cellNeed = ({ text, under = "", quotes }: Cell, right: boolean, weight: Weight): number =>
  right
    ? Math.max(numberWidth(text, TYPE.size, weight), textWidth(under, TYPE.under))
    : Math.max(...(quotes ?? [text]).map((piece) => longestPiece(piece, TYPE.size)), longestPiece(under, TYPE.under));

const sum = (widths: number[]) => widths.reduce((total, width) => total + width, 0);

/** What each column cannot do without. A heading may take two lines, but only when the table is full. */
function needsOf({ head, rows, total }: Table, room: number): number[] {
  const needs = (heading: (text: string) => number) =>
    head.map(
      ({ header, right }, at) =>
        Math.max(
          heading(header),
          ...rows.map((row) => cellNeed(row[at], right, 400)),
          total ? cellNeed(total[at], right, 600) : 0,
        ) + (at === 0 ? 0 : TYPE.gap),
    );
  const onOneLine = needs((header) => textWidth(header, TYPE.size));
  return sum(onOneLine) <= room * 0.9 ? onOneLine : needs((header) => longestPiece(header, TYPE.size));
}

/** Each column's part of the table's width. They add up to one. */
export function columnWidths(table: Table, half = false): number[] {
  const { head } = table;
  const room = half ? HALF : WHOLE;
  const needs = needsOf(table, room);
  const fixed = new Map<number, number>();
  for (;;) {
    const left = room - sum([...fixed.values()]);
    const shares = sum(head.map(({ share }, at) => (fixed.has(at) ? 0 : share)));
    const tight = needs.findIndex((need, at) => !fixed.has(at) && need > (left * head[at].share) / shares);
    if (tight < 0) {
      const widths = head.map(({ share }, at) => fixed.get(at) ?? (left * share) / shares);
      return widths.map((width) => width / sum(widths));
    }
    fixed.set(tight, needs[tight]);
  }
}
