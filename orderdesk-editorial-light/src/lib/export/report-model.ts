import type { Cell as CsvCell } from "@/lib/csv";
import { count, duration, isoDay, money, percent, plural, quantity, shortDate, unitMoney, unitPlain } from "@/lib/format";
import type { DeskMeasure } from "@/lib/roi-measure";

/**
 * What a report says, before anyone decides how it looks. The sheet on screen,
 * the PDF, the HTML file and the CSVs are all drawn from this, so a number can
 * never be one thing on paper and another in a spreadsheet.
 */

export type ReportId = "desk" | "margin" | "not-carried" | "short" | "account" | "audit";

export interface Report {
  id: ReportId;
  title: string;
  /** The account, when the whole report is about one. */
  subject: string | null;
  /** The days it covers: "December 14, 2026 to January 12, 2027". */
  period: string;
  /** What it is narrowed to: "Rockford, Renee Kowalczyk". */
  scope: string;
  /** "Made January 12, 2027 by Renee Kowalczyk" */
  made: string;
  /** A sentence or two with the answer, for someone who reads nothing else. */
  lead: string;
  /** What is on file about the account the report is for. */
  facts?: Figure[];
  /** A short list to act on, before the tables. */
  points?: { title: string; items: string[] };
  figures: Figure[];
  sections: Section[];
  /** How it was counted, and where the numbers come from. */
  notes: string[];
  /** Said in place of everything above when there is nothing to report. */
  empty: { title: string; body: string } | null;
  /** May be handed to the customer: it carries no margin, cost, vendor or internal remark. */
  forCustomer: boolean;
  /** For file names: "2026-12-14 to 2027-01-12". */
  days: string;
}

export interface Figure {
  label: string;
  value: string;
  note?: string;
}

export interface Section {
  title: string;
  note?: string;
  table: Table;
  /** Drawn above its table. */
  chart?: Chart;
  /** Takes half the width of a page, beside its neighbour. */
  half?: boolean;
}

export interface Chart {
  /** What is counted: "Requests". */
  name: string;
  points: { short: string; long: string; value: number }[];
  format: (value: number) => string;
  /** For the scale, when the full form is longer than it needs to be. */
  tick?: (value: number) => string;
  /** Every column wears its value, which leaves its table nothing to add on paper. */
  labelled?: boolean;
}

export interface Cell {
  /** As it reads on paper. Each line of it stands apart from the next. */
  text: string;
  /** As a spreadsheet wants it. The text, unless given. */
  raw?: CsvCell;
  /** The price of one, which may count fractions of a cent. */
  each?: boolean;
  /** A second, quieter line. */
  under?: string;
  /** Where it leads inside the app. */
  href?: string;
  /** Someone's own words. */
  said?: boolean;
  /** The quotes behind a row. */
  quotes?: string[];
}

export interface Table {
  /** Names the CSV: "Margin kept by account". */
  name: string;
  head: { header: string; right: boolean; share: number }[];
  rows: Cell[][];
  total: Cell[] | null;
  /** Said in place of the rows when there are none. */
  empty: string;
  /** Rows there was no room for on paper. */
  more: number;
  csv: { header: string[]; rows: CsvCell[][] };
}

/* ------------------------------------------------------------------ */
/* Cells                                                               */
/* ------------------------------------------------------------------ */

type More = Omit<Cell, "text" | "raw">;

export const words = (text: string | null | undefined, more: More = {}): Cell => ({ text: text ?? "", ...more });
export const said = (text: string, more: More = {}): Cell => ({ text, said: true, ...more });
export const dollars = (value: number, more: More = {}): Cell => ({ text: money(value), raw: value.toFixed(2), ...more });
/** What one of something costs, with up to four decimals. */
export const each = (value: number, more: More = {}): Cell => ({ text: unitMoney(value), raw: unitPlain(value), each: true, ...more });
export const number = (value: number, more: More = {}): Cell => ({ text: count(value), raw: value, ...more });
/** How many of an item: whole, or parts of a foot or a pound. */
export const howMany = (value: number, more: More = {}): Cell => ({ text: quantity(value), raw: value, ...more });
/** A fraction, as a percentage with one decimal. */
export const share = (fraction: number, more: More = {}): Cell => ({
  text: percent(fraction),
  raw: Number.isFinite(fraction) ? (fraction * 100).toFixed(1) : null,
  ...more,
});
/** Work, in seconds. */
export const work = (seconds: number): Cell => ({ text: duration(seconds), raw: Math.round(seconds) });
/** A wait, in minutes. null where there was none, and none says why. */
export const wait = (minutes: number | null, none = ""): Cell =>
  minutes === null ? { text: none, raw: null } : { text: waited(minutes), raw: Math.round(minutes) };
export const day = (moment: string): Cell => ({ text: shortDate(moment), raw: isoDay(new Date(moment)) });
export const quoteList = (ids: string[]): Cell => ({ text: shortList(ids), raw: ids.join(" "), quotes: ids });
export const BLANK: Cell = { text: "", raw: null };

/** "26 min", "5 h 12 min", "19 h", "3 days". Nobody needs the minutes of a wait over a weekend. */
export function waited(minutes: number): string {
  if (minutes >= 2880) return plural(Math.round(minutes / 1440), "day");
  if (minutes >= 600) return `${Math.round(minutes / 60)} h`;
  return minutes < 1 ? "under 1 min" : duration(Math.round(minutes) * 60);
}

/** The middle time from a request to its quote being sent, what it says, and how much of it was work. */
export function timeToAnswer(desk: Pick<DeskMeasure, "turnaround" | "answered"> | null, work?: string): Figure {
  const label = "Time to answer";
  if (!desk) return { label, value: "n/a", note: "No quotes in these days" };
  if (desk.turnaround === null) return { label, value: "n/a", note: "No quote was sent" };
  const what = desk.answered > 1 ? "Half took less" : "From the request to sending it";
  return { label, value: waited(desk.turnaround), note: [what, work && `with ${work} of work`].filter(Boolean).join(", ") };
}

/** What that time runs to, for the small print. */
export const TIMED_TO = "Time to answer runs from the request coming in to the quote being sent. A quote that is not sent has none yet.";

/** What it is where nobody wrote down when a quote went out. */
export function untimedNote(desk: Pick<DeskMeasure, "untimed"> | null): string[] {
  if (!desk || desk.untimed === 0) return [];
  const its = desk.untimed === 1 ? "its" : "their";
  return [`${plural(desk.untimed, "quote")} got ${its} answer without being marked as sent, so ${its} time runs to the approval.`];
}

/** How many quotes a row names before it only counts the rest. */
export const NAMED = 3;
const shortList = (ids: string[]): string =>
  ids.length > NAMED + 1 ? `${ids.slice(0, NAMED).join(", ")} and ${ids.length - NAMED} more` : ids.join(", ");

/** "Rockford", "Rockford and Madison", "Rockford, Madison and Dubuque" */
export const listed = (names: string[]): string =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Someone's remark, closed off so that another sentence can follow it. */
export const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/* ------------------------------------------------------------------ */
/* Tables                                                              */
/* ------------------------------------------------------------------ */

export interface Column<Row> {
  header: string;
  cell: (row: Row) => Cell;
  total?: Cell;
  /** Numbers stand on the right, so that they line up. */
  right?: boolean;
  /** Share of the width on paper. */
  share?: number;
  /** What the spreadsheet gets in place of this column, for one that says two things or leaves out its unit. */
  csv?: { header: string; value: (row: Row) => CsvCell }[];
}

/** Prices in one column get as many decimals as the finest of them, so that they line up at the point. */
function linedUp(rows: Cell[][]): Cell[][] {
  const decimals = ({ text, each: price }: Cell) => (price ? text.length - text.indexOf(".") - 1 : 0);
  const finest = (at: number) => Math.max(...rows.map((row) => decimals(row[at])));
  const most = rows[0]?.map((_, at) => finest(at));
  return rows.map((row) =>
    row.map((cell, at) => (cell.each ? { ...cell, text: cell.text + "0".repeat(most[at] - decimals(cell)) } : cell)),
  );
}

/** Writes rows out for paper and for a spreadsheet in one go. */
export function table<Row>({
  name,
  rows,
  columns,
  empty,
  room = Infinity,
}: {
  name: string;
  rows: Row[];
  columns: Column<Row>[];
  empty: string;
  /** Rows there is room for on paper. The spreadsheet always has all of them. */
  room?: number;
}): Table {
  const forCsv = columns.flatMap(
    ({ header, cell, csv }) =>
      csv ?? [
        {
          header,
          value: (row: Row) => {
            const { text, raw } = cell(row);
            return raw === undefined ? text : raw;
          },
        },
      ],
  );
  return {
    name,
    head: columns.map(({ header, right = false, share: width = 1 }) => ({ header, right, share: width })),
    rows: linedUp(rows.slice(0, room).map((row) => columns.map(({ cell }) => cell(row)))),
    total:
      rows.length > 1 && columns.some(({ total }) => total)
        ? columns.map(({ total }, at) => total ?? (at === 0 ? words("All") : BLANK))
        : null,
    empty,
    more: Math.max(0, rows.length - room),
    csv: { header: forCsv.map(({ header }) => header), rows: rows.map((row) => forCsv.map(({ value }) => value(row))) },
  };
}
