import type { HumanizeChange, Span } from "../../types";
import { spanAt } from "./read";
import type { Edit } from "./tell";

/**
 * A draft while it is being edited. Every edit goes through `change`, which
 * moves all the notes along with the text, so at the end each flag still knows
 * which words it turned into.
 */
export interface Touch extends Span {
  flagIds: readonly string[];
  /** The words that were cut began with a capital, so whatever moves up needs one. */
  capital: boolean;
  /** The sentence was only here for the flagged phrase. */
  drops?: "always" | "when empty";
  /** It put a word like "improve" where a vaguer one was. */
  vague: boolean;
  /** Tidying, not a tell: it says nothing against the sentence it sits in. */
  quiet: boolean;
  /** Spaces, commas and capitals around it are done. */
  mended: boolean;
}

export interface Draft {
  text: string;
  touches: readonly Touch[];
  /** Flagged dashes that still need another mark in their place. */
  dashes: readonly { at: number; flagIds: readonly string[] }[];
  /** Second halves of "not just X, it's Y". */
  reveals: readonly (Span & { flagIds: readonly string[] })[];
  /** Where each flag from the original text has ended up. */
  places: ReadonlyMap<string, Span>;
}

export type NotedEdit = Edit & Pick<Touch, "flagIds"> & Partial<Pick<Touch, "capital" | "drops" | "vague" | "quiet" | "mended">>;

export function openDraft(text: string): Draft {
  return { text, touches: [], dashes: [], reveals: [], places: new Map() };
}

type Side = "start" | "end";

/** Where an offset in the old text sits in the new one. */
function mover(edits: readonly Edit[]): (at: number, side: Side) => number {
  const shifts = [0];
  for (const edit of edits) shifts.push(shifts.at(-1)! + edit.text.length - (edit.end - edit.start));
  return (at, side) => {
    // The first edit that ends after `at`, or at it when we are looking for an end.
    let low = 0;
    let high = edits.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      const { start, end } = edits[middle]!;
      if (end < at || (end === at && (side === "start" || start === end))) low = middle + 1;
      else high = middle;
    }
    const edit = edits[low];
    if (!edit || at <= edit.start) return at + shifts[low]!;
    const newStart = edit.start + shifts[low]!;
    return side === "start" ? newStart : newStart + edit.text.length;
  };
}

const span = (start: number, end: number): Span => ({ start, end: Math.max(start, end) });

/** Applies edits in one go. They must not overlap; a later one that does is left out. */
export function change(draft: Draft, wanted: readonly NotedEdit[]): Draft {
  const edits: NotedEdit[] = [];
  for (const edit of [...wanted].sort((a, b) => a.start - b.start || a.end - b.end)) {
    const last = edits.at(-1);
    const isNew = edit.text !== draft.text.slice(edit.start, edit.end);
    if (isNew && (!last || edit.start >= last.end)) edits.push(edit);
  }
  if (edits.length === 0) return draft;

  const parts: string[] = [];
  let at = 0;
  for (const edit of edits) {
    parts.push(draft.text.slice(at, edit.start), edit.text);
    at = edit.end;
  }
  parts.push(draft.text.slice(at));

  const text = parts.join("");
  const move = mover(edits);
  const moved = <T extends Span>(item: T): T => ({ ...item, ...span(move(item.start, "start"), move(item.end, "end")) });
  // A cut that is only a space now belongs to the words after it, not to the sentence before.
  const settled = (touch: Touch): Touch => (text.slice(touch.start, touch.end).trim() === "" ? { ...touch, start: touch.end } : touch);
  let shift = 0;
  const fresh: Touch[] = edits.map((edit) => {
    const start = edit.start + shift;
    shift += edit.text.length - (edit.end - edit.start);
    const cut = draft.text.slice(edit.start, edit.end);
    return {
      start,
      end: start + edit.text.length,
      flagIds: edit.flagIds,
      capital: edit.capital ?? /^\P{L}*\p{Lu}/u.test(cut),
      drops: edit.drops,
      vague: edit.vague ?? false,
      quiet: edit.quiet ?? false,
      mended: edit.mended ?? false,
    };
  });

  return {
    text,
    touches: [...draft.touches.map(moved), ...fresh].map(settled).sort((a, b) => a.start - b.start || a.end - b.end),
    dashes: draft.dashes
      .filter((dash) => !spanAt(edits, dash.at))
      .map((dash) => ({ ...dash, at: move(dash.at, "start") })),
    reveals: draft.reveals.map(moved).filter((reveal) => reveal.end > reveal.start),
    places: new Map([...draft.places].map(([id, place]) => [id, span(move(place.start, "start"), move(place.end, "end"))])),
  };
}

const INSIDE_WORD = /[\p{L}\p{N}'\u2019]/u;

/** The stretches that read differently now, in whole words, in order, never overlapping. */
export function changesIn({ text, touches }: Draft): HumanizeChange[] {
  const out: { start: number; end: number; flagIds: string[] }[] = [];
  for (const touch of touches) {
    const words = text.slice(touch.start, touch.end);
    let start = touch.start + (words.length - words.trimStart().length);
    let end = touch.end - (words.length - words.trimEnd().length);
    if (end <= start) continue;
    // "Mine" lost a capital letter, not an "ine".
    if (INSIDE_WORD.test(text[start]!)) while (start > 0 && INSIDE_WORD.test(text[start - 1]!)) start--;
    if (INSIDE_WORD.test(text[end - 1]!)) while (end < text.length && INSIDE_WORD.test(text[end]!)) end++;
    const last = out.at(-1);
    if (last && start < last.end) {
      last.end = Math.max(last.end, end);
      last.flagIds.push(...touch.flagIds.filter((id) => !last.flagIds.includes(id)));
    } else {
      out.push({ start, end, flagIds: [...touch.flagIds] });
    }
  }
  return out;
}
