import type { Span, TellFlag } from "../../types";

/** One change to the text. An empty `text` cuts. */
export interface Edit extends Span {
  text: string;
}

/** A tell and what to do about it. `findTells` shows the flag, `humanize` carries out the edits. */
export interface Tell extends Omit<TellFlag, "text" | "replacement"> {
  edits: readonly Edit[];
  /** The sentence goes with it, unless there is a fact in there, or, "when empty", a few real words. */
  dropsSentence?: "always" | "when empty";
  /** What it leaves behind promises "better" and stops there, so an ending built on it can go. */
  vague?: boolean;
  /** Only the word is wrong. The sentence it sits in is fine. */
  wordOnly?: boolean;
  /** The half of a "not just X, it's Y" that makes the big claim. It goes when it says nothing. */
  reveal?: Span;
}

export type Look = Pick<Tell, "id" | "category" | "severity" | "reason">;

/** Swaps the flagged words, or cuts them when `to` is null. */
export function swap(look: Look, start: number, end: number, to: string | null, extra: Partial<Tell> = {}): Tell {
  return { ...look, start, end, edits: [{ start, end, text: to ?? "" }], ...extra };
}
