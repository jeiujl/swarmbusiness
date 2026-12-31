/**
 * Puts the scattered words of a PDF back into rows. A PDF only knows where each
 * piece of text sits on the page, so a table is found again from the places its
 * cells share, and written with its columns lined up.
 */

/** A piece of text and where it sits. The origin is the bottom left of the page. */
export interface Glyphs {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

interface Cell {
  text: string;
  x0: number;
  x1: number;
}

interface Row {
  y: number;
  size: number;
  page: number;
  cells: Cell[];
}

/** Gaps in shares of the font size: nothing, a space, another column. */
const TOUCHING = 0.12;
const APART = 1;

const PAGE_NUMBER = /^(?:page|pg\.?|p\.|pagina)\s?\d{1,3}(?:\s?(?:of|\/|de)\s?\d{1,3})?$|^\d{1,3} of \d{1,3}$/i;

/** Text typed with runs of spaces to line it up is several cells in one piece. */
function piecesOf(glyphs: Glyphs): (Cell & { y: number; size: number })[] {
  const { str, x, y, width, fontSize } = glyphs;
  const each = str.length > 0 ? width / str.length : 0;
  return [...str.matchAll(/\S+(?:\s\S+)*/g)].map((found) => ({
    text: found[0],
    x0: x + found.index * each,
    x1: x + (found.index + found[0].length) * each,
    y,
    size: fontSize || 10,
  }));
}

/** Pieces on one baseline, from left to right, joined where they touch. */
function rowsOn(page: number, glyphs: Glyphs[]): Row[] {
  const pieces = glyphs.flatMap(piecesOf).sort((a, b) => b.y - a.y || a.x0 - b.x0);
  const lines: (typeof pieces)[] = [];
  for (const piece of pieces) {
    const line = lines.at(-1);
    // A raised figure or a smaller unit belongs to the row it stands in.
    if (line && Math.abs(line[0].y - piece.y) <= 0.45 * Math.max(line[0].size, piece.size)) line.push(piece);
    else lines.push([piece]);
  }
  return lines.map((line) => {
    line.sort((a, b) => a.x0 - b.x0);
    const cells: Cell[] = [];
    for (const { text, x0, x1, size } of line) {
      const last = cells.at(-1);
      const gap = last ? (x0 - last.x1) / size : Infinity;
      // Some programs print a word twice to make it bold.
      if (last && last.text.endsWith(text) && x0 < last.x1 - 0.5 * (x1 - x0)) continue;
      if (last && gap < APART) {
        last.text += gap < TOUCHING ? text : ` ${text}`;
        last.x1 = Math.max(last.x1, x1);
      } else cells.push({ text, x0, x1 });
    }
    return { y: line[0].y, size: Math.max(...line.map((piece) => piece.size)), page, cells };
  });
}

interface Column {
  x0: number;
  x1: number;
  width: number;
  /** The rows with a cell in it. */
  rows: Set<number>;
}

const overlaps = (cell: Cell, column: Column) =>
  Math.min(cell.x1, column.x1) - Math.max(cell.x0, column.x0) > Math.min(2, 0.2 * Math.min(cell.x1 - cell.x0, column.x1 - column.x0));

/** The columns of some rows: the places that cells share. Narrow cells come first, because a wide one may lie across several. */
function columnsOf(rows: Row[]): Column[] {
  let columns: Column[] = [];
  const cells = rows.flatMap((row, i) => row.cells.map((cell) => ({ cell, row: i })));
  cells.sort((a, b) => a.cell.x1 - a.cell.x0 - (b.cell.x1 - b.cell.x0));
  for (const { cell, row } of cells) {
    const under = columns.filter((column) => overlaps(cell, column));
    const [column, ...more] = under;
    if (!column) {
      columns.push({ x0: cell.x0, x1: cell.x1, width: cell.text.length, rows: new Set([row]) });
      continue;
    }
    // A heading centred over a wide column looks like a column of its own until something joins the two.
    if (more.length > 0) {
      if (under.some((a, i) => under.some((b, j) => j > i && [...b.rows].some((r) => a.rows.has(r))))) continue;
      for (const other of more) for (const r of other.rows) column.rows.add(r);
      columns = columns.filter((other) => !more.includes(other));
    }
    column.x0 = Math.min(cell.x0, ...under.map(({ x0 }) => x0));
    column.x1 = Math.max(cell.x1, ...under.map(({ x1 }) => x1));
    column.width = Math.max(cell.text.length, ...under.map(({ width }) => width));
    column.rows.add(row);
  }
  return columns.sort((a, b) => a.x0 - b.x0);
}

/** Rows with every cell written under the one above it, two spaces between columns. */
function lined(rows: Row[]): string[] {
  if (rows.every((row) => row.cells.length < 2)) return rows.map((row) => row.cells[0]?.text ?? "");
  const columns = columnsOf(rows);
  const starts: number[] = [];
  columns.forEach((_, i) => starts.push(i === 0 ? 0 : starts[i - 1] + columns[i - 1].width + 2));
  return rows.map((row) => {
    let out = "";
    let at = -1;
    for (const cell of row.cells) {
      // "12,348.00" reaches over the price beside it, and stands in the column behind.
      const column = Math.max(at, columns.findIndex((one, c) => c > at && overlaps(cell, one)));
      if (out) out = column === at ? `${out} ` : `${out}  `.padEnd(starts[column] ?? 0);
      else out = "".padEnd(starts[column] ?? 0);
      out += cell.text;
      at = column;
    }
    return out;
  });
}

/** Whether there is more room above a row than between the rows around it. */
function opens(rows: Row[], i: number): boolean {
  const above = (k: number) => (k > 0 && k < rows.length && rows[k].page === rows[k - 1].page ? rows[k - 1].y - rows[k].y : null);
  const room = above(i);
  // A list goes on over the page. A paragraph starts anew.
  if (room === null) return rows[i].cells.length < 2 || rows[i - 1].cells.length < 2;
  const usual = Math.min(above(i - 1) ?? Infinity, above(i + 1) ?? Infinity);
  return room > 1.7 * rows[i].size && (usual === Infinity ? room > 2.6 * rows[i].size : room > 1.25 * usual);
}

/** Edges no further apart than this were set as one, in points. */
const FLUSH = 2;
const isFlush = (a: number, b: number) => Math.abs(a - b) < FLUSH;

/**
 * Two rows whose cells stand edge under edge or centred, as the heading and the
 * first row of a table do. Any two rows that fill a page overlap somewhere.
 */
function sameColumns(a: Row, b: Row): boolean {
  const shared = b.cells.filter((cell) => a.cells.some(({ x0, x1 }) => isFlush(cell.x0, x0) || isFlush(cell.x1, x1) || isFlush((cell.x0 + cell.x1) / 2, (x0 + x1) / 2))).length;
  return shared > 1 && shared * 2 >= Math.min(a.cells.length, b.cells.length) && Math.abs(a.cells.length - b.cells.length) < 3;
}

/** Where a table ends. A row of one cell is part of it when the table goes on below, or when it hangs under a later column. */
function tableEnd(rows: Row[], from: number): number {
  let end = from + 1;
  let last = rows[from];
  for (let i = from + 1; i < rows.length && i < end + 3; i++) {
    const { cells } = rows[i];
    const apart = opens(rows, i) && rows[i].page === rows[i - 1].page;
    if (apart && !(cells.length > 1 && sameColumns(last, rows[i]))) break;
    if (cells.length > 1) last = rows[i];
    if (cells.length > 1 || (i === end && cells[0].x0 > rows[from].cells[0].x1)) end = i + 1;
  }
  return end;
}

/** The text of a whole document. Pages follow each other, so that a table that runs over a page stays one table. */
export function pagesText(pages: Glyphs[][]): string {
  const rows = pages.flatMap((glyphs, page) => {
    const found = rowsOn(page, glyphs);
    return pages.length > 1 ? found.filter((row) => !PAGE_NUMBER.test(row.cells.map((cell) => cell.text).join(" "))) : found;
  });
  const out: string[] = [];
  for (let i = 0; i < rows.length; ) {
    const end = rows[i].cells.length > 1 ? tableEnd(rows, i) : i + 1;
    if (i > 0 && opens(rows, i)) out.push("");
    out.push(...lined(rows.slice(i, end)).map((text) => text.trimEnd()));
    i = end;
  }
  return out.join("\n").trim();
}
