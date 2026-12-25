import type { Span } from "@/lib/engine/types";

/** `underline` asks for a change, `strike` asks to cut, `quiet` just points at something. */
export type MarkKind = "underline" | "strike" | "quiet";

/** One pencil mark. Leave out the note and it is only a line on the words. */
export interface CopyMark extends Span {
  kind?: MarkKind;
  note?: string;
}

/** A note in the margin, with every place it speaks about. */
export interface MarginNote {
  text: string;
  places: CopyMark[];
}

/** A marked stretch of the text, with whatever is marked inside it. */
export interface MarkedPiece extends Span {
  kind: MarkKind;
  /** Which margin note it belongs to, if any. */
  note: number | null;
  /** True where a note's first mark begins. The note lines up with this one. */
  leads: boolean;
  inner: MarkedPiece[];
}

function inReadingOrder<T extends Span>(marks: readonly T[]): T[] {
  return [...marks].sort((a, b) => a.start - b.start || b.end - a.end);
}

/**
 * Turns a flat list of marks into pieces that can be drawn. A mark inside
 * another is nested, so the outer line stays in one stroke. A mark that runs
 * past the end of the one it started in is cut in two there.
 */
function nest(marks: readonly MarkedPiece[]): MarkedPiece[] {
  const [outer, ...others] = inReadingOrder(marks);
  if (!outer) return [];
  const inside = others.filter((mark) => mark.start < outer.end);
  const after = others.filter((mark) => mark.start >= outer.end);
  const cutOff = inside
    .filter((mark) => mark.end > outer.end)
    .map((mark) => ({ ...mark, start: outer.end, leads: false }));
  const clipped = inside.map((mark) => ({ ...mark, end: Math.min(mark.end, outer.end) }));
  return [{ ...outer, inner: nest(clipped) }, ...nest([...cutOff, ...after])];
}

/** One stroke for each line the mark runs over, so blank lines and indents stay clean. */
function strokes(text: string, { start, end }: Span): Span[] {
  const lines = text.slice(start, end).matchAll(/\S[^\n]*|^[^\n]+/g);
  return Array.from(lines, (line) => ({ start: start + line.index, end: start + line.index + line[0].length }));
}

/** Notes in reading order, and the pieces to draw. The same note twice becomes one note about two places. */
export function readMarks(text: string, marks: readonly CopyMark[]): { notes: MarginNote[]; pieces: MarkedPiece[] } {
  const notes: MarginNote[] = [];
  const pieces: MarkedPiece[] = [];
  const valid = marks.filter((mark) => mark.start >= 0 && mark.end <= text.length && mark.start < mark.end);
  for (const mark of inReadingOrder(valid)) {
    let note = mark.note ? notes.findIndex((known) => known.text === mark.note) : null;
    const isNew = note === -1;
    if (isNew) note = notes.push({ text: mark.note!, places: [] }) - 1;
    if (note !== null) notes[note]!.places.push(mark);
    strokes(text, mark).forEach((stroke, index) => {
      pieces.push({ ...stroke, kind: mark.kind ?? "underline", note, leads: isNew && index === 0, inner: [] });
    });
  }
  return { notes, pieces: nest(pieces) };
}

/**
 * Where each note goes so that it sits beside its mark and never on top of
 * another note. First pass: from the top down, beside the mark or right under
 * the note before. Second pass: from the bottom up, notes that hang below
 * `bottom` move up into whatever space there is. A first note near the top
 * stays beside its mark even then.
 */
export function placeNotes(wanted: readonly number[], heights: readonly number[], bottom: number, gap: number): number[] {
  const tops: number[] = [];
  let free = 0;
  wanted.forEach((top, index) => {
    tops.push(Math.max(top, free));
    free = tops[index]! + heights[index]! + gap;
  });

  const stacked = heights.reduce((total, height) => total + height + gap, -gap);
  let limit = Math.max(bottom, stacked + Math.min(wanted[0] ?? 0, 64));
  for (let index = tops.length - 1; index >= 0; index--) {
    tops[index] = Math.min(tops[index]!, limit - heights[index]!);
    limit = tops[index]! - gap;
  }
  return tops;
}
