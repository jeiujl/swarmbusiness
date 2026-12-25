/**
 * CSV that opens cleanly in Excel and parses cleanly everywhere else: one header row, one record per
 * line, raw numbers, and nothing above or below the table.
 */

export type CsvValue = string | number | boolean | null | undefined;

export interface CsvColumn<Row> {
  /** Carries the unit, for example "Payback (months)". */
  header: string;
  value: (row: Row) => CsvValue;
}

/** Excel reads a file as UTF-8 only when it starts with this. */
export const BYTE_ORDER_MARK = "\uFEFF";
const LINE_END = "\r\n";

const FORMULA_START = /^\s*[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/**
 * Spreadsheets run text that starts with one of these characters as a formula, and names and
 * addresses can come from an imported file. A leading apostrophe makes it plain text.
 */
function guardFormula(text: string): string {
  return FORMULA_START.test(text) && !PLAIN_NUMBER.test(text) ? `'${text}` : text;
}

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const text = guardFormula(value);
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv<Row>(columns: CsvColumn<Row>[], rows: Row[]): string {
  const lines = [
    columns.map((column) => cell(column.header)),
    ...rows.map((row) => columns.map((column) => cell(column.value(row)))),
  ];
  return BYTE_ORDER_MARK + lines.map((line) => line.join(",") + LINE_END).join("");
}

/** Whole dollars, visits and other counts. */
export function whole(value: number | null): number | null {
  return value === null || !Number.isFinite(value) ? null : Math.round(value) || 0;
}

/** Keeps up to `digits` decimals without trailing noise from floating point. */
export function decimals(value: number | null, digits: number): number | null {
  return value === null || !Number.isFinite(value) ? null : Number(value.toFixed(digits)) || 0;
}

/** 0.364 → 36.4, for columns headed "(%)". */
export function percentPoints(share: number | null): number | null {
  return share === null ? null : decimals(share * 100, 1);
}
