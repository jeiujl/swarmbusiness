import type { Span } from "../../types";
import { change, type Draft, type NotedEdit, type Touch } from "./draft";
import { mend } from "./mend";
import { wordsBetween, type DraftWord, type Reading } from "./read";

/** A sentence that had something flagged in it. The others are never looked at. */
export interface TouchedSentence extends Span {
  touches: readonly Touch[];
  words: readonly DraftWord[];
}

export const flagsIn = (touches: readonly Touch[]) => [...new Set(touches.flatMap((touch) => touch.flagIds))];
export const keysOf = (reading: Reading, { start, end }: Span) => wordsBetween(reading.words, start, end).map((word) => word.key);
export const isCut = (touch: Touch) => touch.start === touch.end;

/** A line of a numbered list has to stay, or the count above it is wrong. */
export const isNumbered = (reading: Reading, { start }: Span) => /^[ \t]*\d{1,2}[.)] /.test(reading.flat.slice(start, start + 8));

export function touchedSentences(draft: Draft, reading: Reading): TouchedSentence[] {
  const loud = draft.touches.filter((touch) => !touch.quiet);
  let from = 0;
  return reading.sentences.flatMap((sentence) => {
    while (from < loud.length && loud[from]!.end < sentence.start) from++;
    const touches: Touch[] = [];
    for (let at = from; at < loud.length && loud[at]!.start <= sentence.end; at++) {
      if (loud[at]!.end >= sentence.start) touches.push(loud[at]!);
    }
    return touches.length === 0 ? [] : [{ ...sentence, touches, words: wordsBetween(reading.words, sentence.start, sentence.end) }];
  });
}

/** Cuts whole sentences, and stops their flags from counting against the neighbours. */
export function dropSentences(draft: Draft, sentences: readonly Span[], alongside: readonly NotedEdit[] = []): Draft {
  if (sentences.length === 0) return draft;
  const inside = (touch: Touch, { start, end }: Span) => touch.end >= start && touch.start <= end;
  const edits = sentences.map(({ start, end }): NotedEdit => {
    const flagIds = flagsIn(draft.touches.filter((touch) => inside(touch, { start, end })));
    return { start, end, text: "", flagIds, quiet: true, capital: false };
  });
  const touches = draft.touches.map((touch) => (sentences.some((sentence) => inside(touch, sentence)) ? { ...touch, quiet: true, mended: true } : touch));
  return mend(change({ ...draft, touches }, [...edits, ...alongside]));
}
