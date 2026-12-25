import { columnWidths, SHEET } from "@/lib/export/report-columns";
import type { Cell, Figure, Report, Section, Table } from "@/lib/export/report-model";
import { textWidth, wrapText } from "@/lib/export/text-fit";

/**
 * How tall a report is on paper, worked out from its text before it is drawn.
 * The account review promises one page, so it shows as many rows as fit there,
 * and the sheet on screen then shows the same ones. In points, with the
 * measures of pdf-parts.tsx; the HTML file prints a little shorter.
 */

const PAGE = 792 - 36 - 58;
const WIDTH = (SHEET.width - 2 * SHEET.side) * 0.75;
const HALF = (WIDTH - 24) / 2;
const SIZE = 9;
const LINE = 12;
/** Between two columns. */
const GAP = 10;
/** Most of a line, for what the renderer rounds up. */
const IN_HAND = 10;

const sum = (heights: number[]) => heights.reduce((total, height) => total + height, 0);
const linesOf = (text: string, width: number, size = SIZE) => wrapText(text, width, size).length;

/** Down to the first sentence. A letterhead is taller with a logo or a long address, and nobody knows here whether it has them. */
const headHeight = ({ forCustomer, title, subject, scope }: Report) =>
  forCustomer
    ? 102
    : 24 + 20 * linesOf(subject ?? title, 300, 16) + LINE * (1 + Number(Boolean(subject)) + Number(Boolean(scope)));

function factsHeight(facts: Figure[]): number {
  if (facts.length === 0) return 0;
  let lines = 1;
  let used = 0;
  for (const { label, value } of facts) {
    const width = textWidth(`${label}  ${value}`, SIZE) + 16;
    if (used > 0 && used + width > WIDTH) {
      lines++;
      used = 0;
    }
    used += width;
  }
  return lines * LINE + 4;
}

const figuresHeight = (figures: Figure[]) =>
  figures.length === 0
    ? 0
    : 45 + LINE * Math.max(...figures.map(({ note }) => (note ? linesOf(note, WIDTH / figures.length - 24) : 0)));

const headingHeight = (note?: string) => 35 + (note ? 1 + LINE * linesOf(note, 420) : 0);

function cellHeight({ text, under }: Cell, width: number): number {
  const said = text.split("\n");
  return (
    LINE * sum(said.map((line) => linesOf(line, width))) + 3 * (said.length - 1) + (under ? LINE * linesOf(under, width) : 0)
  );
}

function tableHeight(table: Table, half: boolean): number {
  if (table.rows.length === 0) return LINE;
  const room = (half ? HALF : WIDTH) - GAP * (table.head.length - 1);
  const widths = columnWidths(table, half).map((part) => part * room);
  const head = Math.max(...table.head.map(({ header }, at) => linesOf(header, widths[at])));
  return sum([
    head * LINE + 8.75,
    ...table.rows.map((row) => Math.max(...row.map((cell, at) => cellHeight(cell, widths[at]))) + 8.75),
    table.total ? LINE + 8 : 0,
    6,
    table.more > 0 ? LINE : 0,
  ]);
}

const sectionHeight = ({ note, table, half = false }: Section) => headingHeight(note) + tableHeight(table, half);

/** Two sections of half the width stand side by side, as tall as the taller one. */
function sectionsHeight([first, second, ...others]: Section[]): number {
  if (!first) return 0;
  return first.half && second?.half
    ? Math.max(sectionHeight(first), sectionHeight(second)) + sectionsHeight(others)
    : sectionHeight(first) + sectionsHeight(second ? [second, ...others] : []);
}

export function paperHeight(report: Report): number {
  const { lead, facts = [], figures, points, sections, notes } = report;
  return sum([
    headHeight(report),
    6 + 14 * linesOf(lead, 440, 10),
    factsHeight(facts),
    figuresHeight(figures),
    points ? headingHeight() + 6 + sum(points.items.map((item) => LINE * linesOf(item, 480) + 2)) : 0,
    sectionsHeight(sections),
    15 + sum(notes.map((note) => LINE * linesOf(note, 460) + 2)),
  ]);
}

export const fitsOnePage = (report: Report): boolean => paperHeight(report) + IN_HAND <= PAGE;

/** Cut at a word, or anywhere when there is only one. */
const brief = (text: string, letters: number): string =>
  text.length <= letters ? text : `${text.slice(0, letters).replace(/\s+\S*$/, "")}\u2026`;

/**
 * The last resort for a page that has to hold everything: job names, remarks
 * and notes end after a line or two. The spreadsheets keep all of them.
 */
export const cutShort = (report: Report): Report => ({
  ...report,
  facts: report.facts?.map((fact) => ({ ...fact, value: brief(fact.value, 60) })),
  points: report.points && { ...report.points, items: report.points.items.map((item) => brief(item, 96)) },
  sections: report.sections.map((section) => ({
    ...section,
    table: {
      ...section.table,
      rows: section.table.rows.map((row) => row.map((cell) => ({ ...cell, text: brief(cell.text, 36) }))),
    },
  })),
});
