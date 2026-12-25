import { sentences, wordSpans } from "../../text";
import type { Transcript } from "../../types";

/** Cuts quotes out of transcripts exactly as they were typed, so a creator can find every one of them. */

const FULL_STOPS = /[.!?]["'\u201D\u2019]?(?:\s|$)/;
const MAX_QUOTE_WORDS = 24;

export interface Quote {
  text: string;
  transcriptId: string;
}

/** Matches a phrase however it was typed: any case, either apostrophe, with or without commas. */
export function phrasePattern(phrase: string): RegExp {
  const words = phrase
    .replace(/[?!.,]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['\u2019]/g, "['\\u2019]"));
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])(${words.join("[\\s,]+")})(?![\\p{L}\\p{N}])`, "iu");
}

/** Auto-captions have no stops, so a line ends where the next thought starts. */
function linesOf(text: string): { text: string; start: number; end: number }[] {
  if (FULL_STOPS.test(text)) return sentences(text);
  const spans = wordSpans(text);
  const out: { text: string; start: number; end: number }[] = [];
  let from = 0;
  const cut = (to: number) => {
    if (to <= from) return;
    const start = spans[from]!.start;
    const end = spans[to - 1]!.end;
    out.push({ text: text.slice(start, end), start, end });
    from = to;
  };
  spans.forEach((span, index) => {
    // "it is so forgiving" carries on. "so what i do is" starts again.
    const carriesOn = /^so$/i.test(span.text) && /^(?:is|are|was|were|it's|they're|just|been|be|not)$/i.test(spans[index - 1]?.text ?? "");
    if (index - from >= 5 && !carriesOn && /^(?:and|so|but|because|if|then|honestly)$/i.test(span.text)) cut(index);
  });
  cut(spans.length);
  return out;
}

export interface Line {
  text: string;
  transcriptId: string;
  /** Position in its transcript. */
  index: number;
}

export function readLines(transcripts: readonly Transcript[]): Line[] {
  return transcripts.flatMap(({ id, text }) => linesOf(text).map((line, index) => ({ text: line.text, transcriptId: id, index })));
}

const size = (text: string) => wordSpans(text).length;

/**
 * The line that contains the phrase, with enough around it to make sense:
 * "Fact or hype?" and the answer after it, "That's dinner." and what came before.
 */
export function quoteWith(transcript: Transcript, pattern: RegExp, wants: "after" | "before" | "alone"): Quote | null {
  const lines = linesOf(transcript.text);
  const at = lines.findIndex((line) => pattern.test(line.text));
  if (at === -1) return null;
  let first = at;
  let last = at;
  const length = () => size(transcript.text.slice(lines[first]!.start, lines[last]!.end));
  while (wants === "after" && last + 1 < lines.length && length() < 12 && length() + size(lines[last + 1]!.text) <= MAX_QUOTE_WORDS) last++;
  while (wants === "before" && first > 0 && length() < 8 && length() + size(lines[first - 1]!.text) <= MAX_QUOTE_WORDS) first--;
  const text = transcript.text.slice(lines[first]!.start, lines[last]!.end).trim();
  return { text: shorten(text), transcriptId: transcript.id };
}

/** A very long line stops at a natural pause. What's left is still exactly what they said. */
export function shorten(text: string): string {
  const spans = wordSpans(text);
  if (spans.length <= MAX_QUOTE_WORDS + 4) return text;
  const pause = spans.findLastIndex((span, index) => index >= 9 && index <= MAX_QUOTE_WORDS && /^(?:and|because|but|which|so|when|if)$/i.test(span.text));
  return text.slice(0, spans[(pause === -1 ? MAX_QUOTE_WORDS : pause) - 1]!.end);
}
