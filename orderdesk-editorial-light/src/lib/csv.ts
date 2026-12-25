/**
 * Reading and writing CSV. Written for the two places it has to survive: Excel
 * on a distributor's PC, and an ERP import that rejects the file over one bad
 * quote mark. Descriptions here are full of inch marks and commas.
 */

export type Cell = string | number | boolean | null | undefined;

export interface Column<Row> {
  header: string;
  value: (row: Row) => Cell;
}

/**
 * A cell that starts like a formula is run by Excel when the file is opened,
 * and these cells carry text that strangers emailed in. A leading apostrophe
 * makes Excel treat it as text. Real numbers are left alone.
 */
const defused = (text: string) =>
  /^[=+\-@\t\r]/.test(text) && !/^[+-]?[\d,]*\.?\d+%?$/.test(text) ? `'${text}` : text;

function escaped(value: Cell, delimiter: string): string {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const text = defused(String(value));
  return /["\r\n]|^\s|\s$/.test(text) || text.includes(delimiter)
    ? `"${text.replaceAll('"', '""')}"`
    : text;
}

export interface CsvOptions {
  /** What stands between cells. A comma unless the reader wants something else. */
  delimiter?: string;
  /** Some imports take rows only. */
  header?: boolean;
}

/** RFC 4180: CRLF line ends, quotes doubled, a header row first. */
export function toCsv<Row>(
  rows: Row[],
  columns: Column<Row>[],
  { delimiter = ",", header = true }: CsvOptions = {},
): string {
  const cells = rows.map((row) => columns.map((c) => c.value(row)));
  return [...(header ? [columns.map((c) => c.header)] : []), ...cells]
    .map((line) => `${line.map((cell) => escaped(cell, delimiter)).join(delimiter)}\r\n`)
    .join("");
}

/** Tells Excel the file is UTF-8. Leave it off files an ERP will read. */
export const UTF8_BOM = "\uFEFF";

/**
 * The text of a file, whatever program wrote it: UTF-8, the UTF-16 that Excel
 * calls "Unicode text", or the old Windows code page.
 */
export function decodeText(bytes: Uint8Array): string {
  const [a, b] = bytes;
  if ((a === 0xff && b === 0xfe) || (a === 0xfe && b === 0xff)) {
    return new TextDecoder(a === 0xff ? "utf-16le" : "utf-16be").decode(bytes);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** The delimiter that splits the first rows most evenly. */
export function sniffDelimiter(text: string): "," | "\t" | ";" | "|" {
  // Marks inside quotes are text, and a title above the table has none at all.
  const sample = text
    .slice(0, 20_000)
    .replace(/"(?:[^"]|"")*"/g, "")
    .split(/\r\n|\n|\r/)
    .filter((line) => line.trim() !== "")
    .slice(0, 12);
  /** Marks per row, times the rows that agree on that number. */
  const score = (d: string) => {
    const rows = new Map<number, number>();
    for (const line of sample) {
      const marks = line.split(d).length - 1;
      rows.set(marks, (rows.get(marks) ?? 0) + 1);
    }
    return Math.max(...[...rows].map(([marks, times]) => marks * times));
  };
  const ranked = ([",", "\t", ";", "|"] as const).map((d) => [d, score(d)] as const);
  return ranked.reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

/** One row of a file, and which row it is when the file is open in a spreadsheet. */
export interface CsvRow {
  row: number;
  cells: string[];
}

/** Rows with their numbers. Blank rows are left out but still counted. */
export function parseCsvRows(input: string, delimiter: string = sniffDelimiter(input)): CsvRow[] {
  const text = input.startsWith(UTF8_BOM) ? input.slice(1) : input;
  const rows: CsvRow[] = [];
  let at = 1;
  let cells: string[] = [];
  let cell = "";
  let quoted = false;

  const endCell = () => {
    cells.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (cells.some((c) => c.trim() !== "")) rows.push({ row: at, cells });
    cells = [];
    at++;
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (ch === delimiter) endCell();
    else if (ch === "\n") endRow();
    else if (ch === "\r") {
      if (text[i + 1] !== "\n") endRow();
    } else cell += ch;
  }
  if (cell !== "" || cells.length > 0) endRow();
  return rows;
}

/** Rows of text cells. Handles quoted line breaks, doubled quotes, a BOM and uneven rows. */
export const parseCsv = (input: string, delimiter?: string): string[][] =>
  parseCsvRows(input, delimiter).map(({ cells }) => cells);
