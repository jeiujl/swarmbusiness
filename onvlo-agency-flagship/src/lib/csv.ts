export interface CsvColumn<Row> {
  header: string;
  value: (row: Row) => string | number | null | undefined;
}

/* A cell that starts like a formula is run by spreadsheets, and these cells can hold text
   that came in from outside. A leading apostrophe keeps it as text. Signed numbers and
   phone numbers are left alone. */
const FORMULA = /^[=@\t\r]/;
const SIGNED = /^[+-]/;
const PLAIN_SIGNED = /^[+-][\d\s().,]*$/;

function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const risky = FORMULA.test(value) || (SIGNED.test(value) && !PLAIN_SIGNED.test(value));
  const text = risky ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Comma-separated values as described by RFC 4180. */
export function toCsv<Row>(rows: readonly Row[], columns: ReadonlyArray<CsvColumn<Row>>): string {
  const lines = [
    columns.map((column) => cell(column.header)),
    ...rows.map((row) => columns.map((column) => cell(column.value(row)))),
  ];
  return lines.map((line) => line.join(",") + "\r\n").join("");
}
