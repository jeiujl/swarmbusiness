import { fileNoteIn } from "@/lib/attached";
import type { EngineResult, SourcePartKind, Span } from "@/lib/types";
import { gridOf, isRule, tableRuns } from "./columns";

/**
 * Cuts a document into pieces that can be drawn: rows and columns as they were
 * typed, with every piece knowing which order line or header fact was read from
 * it. The pieces put back together are always the exact text.
 */

/** Facts about the whole order that point back at words in the document. */
export type FactId = "po" | "job" | "needBy" | "rush" | "shipTo";
export const FACT_IDS: FactId[] = ["po", "job", "needBy", "rush", "shipTo"];

/** A sentence no line uses, called by where it starts. */
export type RemarkId = `said-${number}`;
/** Whatever can be lit in the document besides a line. */
export type PlaceId = FactId | RemarkId;

export interface Piece {
  /** Where it starts in the document. */
  start: number;
  text: string;
  part: SourcePartKind | null;
  fact: FactId | null;
  remark: RemarkId | null;
}

/** Neighbouring pieces read as the same order line. */
export interface Run {
  start: number;
  lineId: string | null;
  /** Lines that stand for the very same words: everything they had "last time". */
  others: string[];
  /** The first words of that line in the document. */
  first: boolean;
  /** Not the line itself, but words elsewhere that speak of it: a new count, or that they do not want it after all. */
  beside: boolean;
  pieces: Piece[];
}

export interface Cell {
  runs: Run[];
  /** Spaces, tabs or pipes up to the next cell. Kept, but takes no room. */
  gap: string;
}

export interface TextRow {
  start: number;
  cells: Cell[];
  /** The order line this row belongs to, when it belongs to just one. */
  lineId: string | null;
  others: string[];
  beside: boolean;
  /** The last of its two cells was pushed to the right edge with the space bar. */
  aside: boolean;
}

export interface TextBlock {
  /** file: the row that says which file follows, or could not be read. */
  kind: "prose" | "table" | "rule" | "file";
  start: number;
  rows: TextRow[];
  /** Why the engine left this out of the order. */
  ignored: string | null;
  /** The reason again, where it has to be said: once for a stretch of the same. */
  note: string | null;
}

/** The words of a cell, without the space after them. */
export const wordsIn = (cell: Cell): string =>
  cell.runs.flatMap((run) => run.pieces.map((piece) => piece.text)).join("");

export const isBlank = (row: TextRow): boolean => row.cells.every((cell) => wordsIn(cell).trim() === "");

interface Mark extends Span {
  lineId?: string;
  beside?: true;
  part?: SourcePartKind;
  fact?: FactId;
  remark?: RemarkId;
}

const overlaps = (a: Span, b: Span) => a.start < b.end && a.end > b.start;
const covers = (mark: Span, at: number) => mark.start <= at && at < mark.end;
const size = ({ start, end }: Span) => end - start;

function marksOf(result: EngineResult | null): Mark[] {
  if (!result) return [];
  const facts = FACT_IDS.flatMap((fact): Mark[] => {
    const span = result.header[fact]?.span;
    return span ? [{ ...span, fact }] : [];
  });
  const lines = result.lines.flatMap(({ id, source }): Mark[] => [
    { start: source.start, end: source.end, lineId: id },
    ...source.parts.map(({ start, end, kind }) => ({ start, end, part: kind })),
  ]);
  const beside = result.lines.flatMap(({ id, leftOff, said = [] }) =>
    [...said, ...(leftOff ? [leftOff] : [])].map(({ start, end }): Mark => ({ start, end, lineId: id, beside: true })),
  );
  const remarks = result.remarks.map(({ start, end }): Mark => ({ start, end, remark: `said-${start}` }));
  return [...facts, ...lines, ...beside, ...remarks];
}

/** Every row of the text with its line break, so nothing is lost between them. */
function rowsOf(text: string): Span[] {
  const rows: Span[] = [];
  for (const { index, 0: row } of text.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    rows.push({ start: index, end: index + row.length });
  }
  return rows;
}

function runsIn(text: string, range: Span, marks: Mark[], seen: Set<string>): Run[] {
  const near = marks.filter((mark) => overlaps(mark, range));
  const cuts = [...new Set([range, ...near].flatMap((mark) => [mark.start, mark.end]))]
    .filter((at) => at >= range.start && at <= range.end)
    .sort((a, b) => a - b);

  const runs: Run[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const start = cuts[i];
    const here = near.filter((mark) => covers(mark, start));
    // Words added by hand can stand inside a longer line. They are the closer fit.
    const [owner, ...more] = here.filter((mark) => mark.lineId).sort((a, b) => size(a) - size(b));
    const lineId = owner?.lineId ?? null;
    const beside = owner?.beside ?? false;
    const piece: Piece = {
      start,
      text: text.slice(start, cuts[i + 1]),
      part: here.find((mark) => mark.part)?.part ?? null,
      fact: here.find((mark) => mark.fact)?.fact ?? null,
      remark: here.find((mark) => mark.remark)?.remark ?? null,
    };
    const last = runs.at(-1);
    if (last?.lineId === lineId && last.beside === beside) last.pieces.push(piece);
    else {
      const same = new Set(more.filter((mark) => size(mark) === size(owner)).map((mark) => mark.lineId!));
      const others = [...same].filter((id) => id !== lineId);
      const first = lineId !== null && !beside && !seen.has(lineId);
      runs.push({ start, lineId, others, first, beside, pieces: [piece] });
      if (first) seen.add(lineId);
    }
  }
  return runs;
}

/** Cell edges inside one row, as positions in the document. Each cell takes the space after it along. */
function cellRanges(row: Span, cells: (Span | null)[]): (Span & { next: number })[] {
  // A line drawn under the headings is all space: the table draws its own.
  if (!cells.some(Boolean)) return [{ start: row.start, end: row.start, next: row.end }];
  let from = row.start;
  return cells.map((cell, i) => {
    const following = cells.slice(i + 1).find(Boolean);
    const next = following ? row.start + following.start : row.end;
    const start = from;
    if (!cell) return { start, end: start, next: start };
    from = next;
    return { start, end: row.start + cell.end, next };
  });
}

/** A row that goes on for longer than a page was never broken by hand. */
const PAGE = 100;

/**
 * Where the words start that somebody pushed to the right edge of the page: a
 * total under its column, the page number beside a title. In letters of uneven
 * width that many spaces lead anywhere but there.
 */
function pushedAt(row: string, widest: number): number | null {
  const at = [...row.matchAll(/ {8,}(?=\S)/g)].map((gap) => gap.index + gap[0].length).at(-1) ?? 0;
  return at > Math.max(40, Math.min(widest, PAGE) / 2) ? at : null;
}

/** Space, and the "> " of a quoted row unless there is nothing else in it. */
const BEFORE_WORDS = /^[\s>]*(?=[^\s>])|^\s*/;

export function layOut(
  text: string,
  result: EngineResult | null,
  { tables = true }: { tables?: boolean } = {},
): TextBlock[] {
  const marks = marksOf(result);
  const rows = rowsOf(text);
  const typed = rows.map((row) => text.slice(row.start, row.end).trimEnd());
  const widest = Math.max(0, ...typed.map((row) => row.length));
  const seen = new Set<string>();

  const grids = new Map<number, { cells: (Span | null)[]; table: number }>();
  for (const run of tables ? tableRuns(typed) : []) {
    const grid = gridOf(typed.slice(run.start, run.end));
    grid?.forEach((cells, i) => grids.set(run.start + i, { cells, table: run.start }));
  }

  const reasonFor = (row: Span, i: number): string | null => {
    if (typed[i].trim() === "") return null;
    const start = row.start + BEFORE_WORDS.exec(typed[i])![0].length;
    const end = row.start + typed[i].length;
    return result?.ignored.find((span) => span.start <= start && span.end >= end)?.reason ?? null;
  };

  const blocks: (TextBlock & { table: number })[] = [];
  let before: string | null = null;
  rows.forEach((row, i) => {
    const grid = grids.get(i);
    const kind: TextBlock["kind"] = grid ? "table" : isRule(typed[i]) ? "rule" : fileNoteIn(typed[i]) ? "file" : "prose";
    const table = grid?.table ?? -1;
    const last = blocks.at(-1);
    // An empty row carries on whatever it stands in, so a quoted thread stays one block.
    const blank = typed[i] === "";
    const ignored = blank && last?.ignored && result?.ignored.some((span) => covers(span, row.start))
      ? last.ignored
      : reasonFor(row, i);

    const pushed = tables && kind === "prose" ? pushedAt(typed[i], widest) : null;
    const whole = { start: row.start, end: row.end, next: row.end };
    const ranges = kind === "table"
      ? cellRanges(row, grid!.cells)
      : pushed === null
        ? [whole]
        : [
            { start: row.start, end: row.start + typed[i].slice(0, pushed).trimEnd().length, next: row.start + pushed },
            { ...whole, start: row.start + pushed },
          ];
    const cells = ranges.map(({ start, end, next }): Cell => ({
      runs: runsIn(text, { start, end }, marks, seen),
      gap: text.slice(end, next),
    }));
    const owned = cells.flatMap((cell) => cell.runs.filter((run) => run.lineId));
    const one = new Set(owned.map((run) => run.lineId)).size === 1 ? owned[0] : null;
    const drawn: TextRow = {
      start: row.start,
      cells,
      lineId: one?.lineId ?? null,
      others: one?.others ?? [],
      beside: one !== null && owned.every((run) => run.beside),
      aside: pushed !== null,
    };
    if (last && last.kind === kind && last.table === table && last.ignored === ignored) {
      last.rows.push(drawn);
    } else {
      blocks.push({ kind, table, start: row.start, rows: [drawn], ignored, note: ignored === before ? null : ignored });
    }
    if (!blank) before = ignored;
  });
  return blocks;
}
