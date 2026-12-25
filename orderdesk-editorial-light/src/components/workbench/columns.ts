import type { Span } from "@/lib/types";

/**
 * Finds the columns in rows that someone lined up by hand, or pasted from a
 * spreadsheet, so they can be shown as real columns in any typeface. Works on
 * the characters alone and never changes them.
 */

/** Two or more spaces, a tab, or a pipe. */
const CELL = /[^\s|](?:[^\t|]*?[^\s|])??(?= {2,}|\t| *\||\s*$)/g;
/** The same, but two spaces after a full stop are just how some people type. */
const SENTENCE = /[^\s|](?:[^\t|]*?[^\s|])??(?=(?<![.!?:]) {2,}| {3,}|\t| *\||\s*$)/g;

const cut = (row: string, at: RegExp): Span[] =>
  [...row.matchAll(at)].map(({ index, 0: text }) => ({ start: index, end: index + text.length }));

/** The cells of one row, judged by that row alone. Sentences stay whole unless the row has columns anyway. */
export const cellsIn = (row: string): Span[] => {
  const sentences = cut(row, SENTENCE);
  return sentences.length > 1 ? cut(row, CELL) : sentences;
};

/** "-----", "=====", "___": a line drawn with the keyboard. */
export const isRule = (row: string): boolean => /^\s*[-_=*~+|][-_=*~+| ]{5,}$/.test(row);

/** Characters that sit in the same place in most rows belong to the same column. */
function columnsByPosition(rows: Span[][]): Span[] {
  const width = Math.max(...rows.flat().map((cell) => cell.end));
  const taken = new Array<number>(width).fill(0);
  for (const cell of rows.flat()) for (let at = cell.start; at < cell.end; at++) taken[at]++;

  const stray = Math.floor(rows.length * 0.12);
  const columns: Span[] = [];
  for (let at = 0; at < width; at++) {
    if (taken[at] <= stray) continue;
    const last = columns.at(-1);
    if (last?.end === at) last.end = at + 1;
    else columns.push({ start: at, end: at + 1 });
  }
  return columns;
}

const overlap = (a: Span, b: Span) => Math.min(a.end, b.end) - Math.max(a.start, b.start);

/** Puts every cell under the column it overlaps most. Two cells that land together become one. */
function placeByPosition(cells: Span[], columns: Span[]): (Span | null)[] {
  const placed = columns.map((): Span | null => null);
  for (const cell of cells) {
    const shared = columns.map((column) => overlap(cell, column));
    const at = shared.indexOf(Math.max(...shared));
    const there = placed[at];
    placed[at] = there ? { start: there.start, end: cell.end } : cell;
  }
  return placed;
}

/** With tabs and pipes the column is how many of them came before. */
function placeByDelimiter(row: string, cells: Span[], delimiter: string): (Span | null)[] {
  const lead = delimiter === "|" && row.trimStart().startsWith("|") ? 1 : 0;
  const placed: (Span | null)[] = [];
  for (const cell of cells) {
    const at = row.slice(0, cell.start).split(delimiter).length - 1 - lead;
    while (placed.length < at) placed.push(null);
    placed[at] = placed[at] ? { start: placed[at].start, end: cell.end } : cell;
  }
  return placed;
}

/** The rows as a grid, every row with the same number of columns. Null when they do not form one. */
export function gridOf(rows: string[]): (Span | null)[][] | null {
  const cells = rows.map((row) => (isRule(row) ? [] : cellsIn(row)));
  const delimiter = ["\t", "|"].find(
    (mark) => rows.filter((row) => row.includes(mark)).length > rows.length / 2,
  );
  const columns = delimiter ? [] : columnsByPosition(cells.filter((row) => row.length > 0));
  const grid = rows.map((row, i) =>
    delimiter ? placeByDelimiter(row, cells[i], delimiter) : placeByPosition(cells[i], columns),
  );
  const width = Math.max(...grid.map((row) => row.length));
  const written = cells.filter((row) => row.length > 0).length;
  const filled = grid.filter((row) => row.filter(Boolean).length > 1).length;
  if (width < 2 || filled < Math.max(2, written / 2)) return null;
  return grid.map((row) => [...row, ...new Array<null>(width - row.length).fill(null)]);
}

/** Groups of neighbouring rows that may be a table, as [first, last + 1]. */
export function tableRuns(rows: string[]): Span[] {
  const runs: Span[] = [];
  let run: Span | null = null;
  rows.forEach((row, i) => {
    const cells = cellsIn(row);
    // A wrapped description, or a drawn line, belongs to the table it stands in.
    const goesOn = run !== null && (isRule(row) || (cells.length === 1 && /^(\s{3,}|\t)/.test(row)));
    if (cells.length > 1 && !isRule(row)) {
      run ??= { start: i, end: i };
      run.end = i + 1;
    } else if (!goesOn) {
      if (run && run.end - run.start > 1) runs.push(run);
      run = null;
    }
  });
  if (run && (run as Span).end - (run as Span).start > 1) runs.push(run);
  return runs;
}
