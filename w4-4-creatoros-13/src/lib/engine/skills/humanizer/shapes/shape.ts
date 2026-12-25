import { SENTENCE_START } from "../../../lexicons/tell-kit";
import { likeCase } from "../match";
import { touches, wordsBetween, type Reading } from "../read";
import { swap, type Look, type Tell } from "../tell";

/** A tell that is a pattern and not a word. It finds itself in a draft and knows how to undo itself. */
export type Shape = (reading: Reading) => Tell[];

export const PRONOUN = "it|they|we|you|i|he|she|this|that|these|those";
/** What joins the two halves of "not just X, it's Y". */
export const JOINER = "(?:,| ?\\u2014| ?\\u2013|;| -)";
export const END_OF_THOUGHT = "[^.!?\\u2026\\n]";

/** Runs a pattern over the draft. `make` returns null when the match is an honest use. */
export function shape(look: Look, source: string, make: (match: RegExpExecArray, reading: Reading, look: Look) => Tell | null): Shape {
  const pattern = new RegExp(source, "giu");
  return (reading) => {
    const found: Tell[] = [];
    for (const match of reading.flat.matchAll(pattern)) {
      const tell = make(match, reading, look);
      if (tell && !touches(reading.held, tell.start, tell.end)) found.push(tell);
    }
    return found;
  };
}

export const look = (id: string, category: Look["category"], severity: Look["severity"], reason: string): Look => ({ id, category, severity, reason });

/** Flags a whole match and swaps it, keeping its capitals. */
export const swapAll = (match: RegExpExecArray, reading: Reading, kind: Look, to: string | null, extra: Partial<Tell> = {}) => {
  const start = match.index;
  const end = start + match[0].length;
  return swap(kind, start, end, to === null ? null : likeCase(reading.text.slice(start, end), to), extra);
};

export const keysIn = (reading: Reading, start: number, end: number) => wordsBetween(reading.words, start, end).map((word) => word.key);
export const before = (reading: Reading, at: number, size = 60) => reading.flat.slice(Math.max(0, at - size), at);
export const opensSentence = (reading: Reading, at: number) => SENTENCE_START.test(before(reading, at));
