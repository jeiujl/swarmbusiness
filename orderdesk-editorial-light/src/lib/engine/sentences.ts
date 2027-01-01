import type { TextRow } from "@/lib/engine/rows";
import type { Span } from "@/lib/types";

/** The sentences of a message, which end at a stop or with their row. */

export interface Sentence extends Span {
  /** In plain lower case. */
  text: string;
}

/** The sentences of some rows. A row that was wrapped goes on below. */
export function sentencesOf(text: string, rows: TextRow[]): Sentence[] {
  const sentences: Sentence[] = [];
  let open: Span | null = null;
  const close = (end: number) => {
    if (open && end > open.start) sentences.push({ start: open.start, end, text: text.slice(open.start, end).replace(/\s+/g, " ") });
    open = null;
  };
  rows.forEach((row, i) => {
    const next = rows[i + 1];
    let from = row.start;
    open ??= { start: from, end: from };
    for (const stop of row.text.matchAll(/[.!?]{1,3}(?= [^a-z]| [a-z]{1,20}\b|$)/g)) {
      const end = row.start + stop.index + stop[0].length;
      // "Attn. Bob", "20 amp. breakers" and "no. 4" end nothing.
      if (stop[0] === "." && /\b(?:[a-z]|no|attn|approx|qty|amp|ft|in|st|ave|rd|dr|mr|mrs|ms|inc|co|ext|bldg|vs|etc|min|max)$/.test(text.slice(from, row.start + stop.index)) && end < row.end) continue;
      close(end);
      from = end + 1;
      open = from < row.end ? { start: from, end: from } : null;
    }
    const wrapped = next && !next.opens && row.text.length > 45 && !/^\W/.test(next.text) && !/[:;,]$/.test(row.text);
    if (!wrapped) close(row.end);
  });
  return sentences;
}

/** The text of a sentence with single spaces, and where each of its characters stands. */
export function flattened(text: string, { start, end }: Span): { flat: string; at: number[] } {
  let flat = "";
  const at: number[] = [];
  for (let i = start; i < end; i++) {
    const isSpace = /\s/.test(text[i]);
    if (isSpace && (flat === "" || flat.endsWith(" "))) continue;
    flat += isSpace ? " " : text[i];
    at.push(i);
  }
  at.push(end);
  return { flat, at };
}
