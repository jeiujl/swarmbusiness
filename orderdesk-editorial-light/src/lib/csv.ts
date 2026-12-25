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

function escaped(value: Cell): string {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const text = defused(String(value));
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** RFC 4180: CRLF line ends, quotes doubled, a header row first. */
export function toCsv<Row>(rows: Row[], columns: Column<Row>[]): string {
  const lines = [columns.map((c) => escaped(c.header)), ...rows.map((row) => columns.map((c) => escaped(c.value(row))))];
  return lines.map((cells) => cells.join(",")).join("\r\n") + "\r\n";
}

/** Tells Excel the file is UTF-8. Leave it off files an ERP will read. */
export const UTF8_BOM = "\uFEFF";

/** The delimiter that splits the first few rows most evenly. */
export function sniffDelimiter(text: string): "," | "\t" | ";" | "|" {
  const sample = text.split(/\r?\n/, 6).filter(Boolean);
  const score = (d: string) => {
    const counts = sample.map((line) => line.split(d).length - 1);
    return Math.min(...counts) > 0 ? counts[0] : 0;
  };
  const ranked = ([",", "\t", ";", "|"] as const).map((d) => [d, score(d)] as const);
  return ranked.reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

/** Rows of text cells. Handles quoted line breaks, doubled quotes, a BOM and uneven rows. */
export function parseCsv(input: string, delimiter: string = sniffDelimiter(input)): string[][] {
  const text = input.startsWith(UTF8_BOM) ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.length > 1 || row[0].trim() !== "") rows.push(row);
    row = [];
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
    else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length > 0) endRow();
  return rows;
}
