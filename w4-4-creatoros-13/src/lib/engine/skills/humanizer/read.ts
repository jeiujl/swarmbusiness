import { sentences } from "../../text";
import type { Span } from "../../types";

/**
 * A draft laid out for editing. Every offset points into the text exactly as it
 * was pasted, so a flag always marks the right characters.
 */
export interface Reading {
  text: string;
  /** Same length as `text`, with straight quotes and plain spaces, so a pattern only has to know one kind. */
  flat: string;
  words: readonly DraftWord[];
  /** Quotes, links, names, tags and slots. Nobody edits these. In order, never overlapping. */
  held: readonly Span[];
  /** Sentences with any emoji that trails them. Pieces with no words belong to the sentence before. */
  sentences: readonly Span[];
}

export interface DraftWord extends Span {
  /** Lower case, straight apostrophe, nothing invisible. "Cutting-edge" is two words here. */
  key: string;
}

/* ---------------------------- Things to leave alone -------------------- */

/** "Use code ELEVATE" and "Comment UNLOCK": the word is a key, not a claim. */
const KEYWORD = /\b(?:codes?|coupon|voucher|promo|keyword|comment|reply|type|text|dm|message|send|say|word)(?: me| us)?(?: the word| with)?[: ]+["']?([A-Z][A-Z\d-]{2,})\b/gi;
const END_OF_LINK = `[^\\s<>"]*[^\\s<>".,!?;:)\\]]`;
const HELD: readonly RegExp[] = [
  new RegExp(`(?:https?:\\/\\/|www\\.)${END_OF_LINK}`, "gi"),
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  new RegExp(`\\b[a-z\\d-]+(?:\\.[a-z\\d-]+)*\\.(?:com|co|org|net|io|app|shop|store|dev|me|tv|uk|eu|example|demo)\\b(?:\\/${END_OF_LINK})?`, "gi"),
  /[@#][\p{L}\p{N}_](?:[\p{L}\p{N}_.]*[\p{L}\p{N}_])?/gu,
  /\[[^[\]\n]{1,80}\](?:\([^()\n]{0,200}\))?/g,
  /<\/?[a-z][^<>\n]{0,200}>/gi,
  /`[^`\n]+`/g,
  /^[ \t]*>.*$/gm,
];
/** A quote opens after a space and closes before one, so the inch marks in 'a 9" tin' don't count. */
const QUOTED = [
  /(^|[\s([\u2014\u2013-])("[^\s"][^"]{0,1200}[^\s"]"|"[^\s"]")(?![\p{L}\p{N}])/gu,
  /(^|[\s([\u2014\u2013-])('[^'\n]{1,60}')(?![\p{L}\p{N}])/gu,
];
/** Curly, German and French quotes. */
const PAIRED = /\u201C[^\u201C\u201D]{1,1500}\u201D|\u201E[^\u201E\u201C\u201D]{1,1500}[\u201C\u201D]|\u00AB[^\u00AB\u00BB]{1,1500}\u00BB/g;

/** Straight quotes and plain spaces, one character for one character. */
export function flatten(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/[\u00A0\u202F\u2009]/g, " ")
    .replace(/[\u2010\u2011]/g, "-");
}

function keywordsIn(flat: string): Span[] {
  return [...flat.matchAll(KEYWORD)].flatMap((match) => {
    const word = match[1]!;
    const end = match.index + match[0].length;
    return word === word.toUpperCase() ? [{ start: end - word.length, end }] : [];
  });
}

function quotesIn(text: string, flat: string): Span[] {
  const spans = [...text.matchAll(PAIRED)].map((match) => ({ start: match.index, end: match.index + match[0].length }));
  for (const pattern of QUOTED) {
    for (const match of flat.matchAll(pattern)) {
      const start = match.index + match[1]!.length;
      spans.push({ start, end: start + match[2]!.length });
    }
  }
  // A whole draft pasted inside quotation marks is still a draft.
  const from = text.length - text.trimStart().length;
  const to = text.trimEnd().length;
  return spans.filter((span) => span.start > from || span.end < to);
}

function merge(spans: readonly Span[]): Span[] {
  const out: Span[] = [];
  for (const span of [...spans].sort((a, b) => a.start - b.start || b.end - a.end)) {
    const last = out.at(-1);
    if (last && span.start < last.end) last.end = Math.max(last.end, span.end);
    else if (span.end > span.start) out.push({ start: span.start, end: span.end });
  }
  return out;
}

/** The first of `spans` that ends after `at`. They have to be in order. */
export function firstAfter(spans: readonly Span[], at: number): number {
  let low = 0;
  let high = spans.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (spans[middle]!.end <= at) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function touches(spans: readonly Span[], start: number, end: number): boolean {
  const next = spans[firstAfter(spans, start)];
  return next !== undefined && next.start < end;
}

/** The span that `at` falls in. */
export function spanAt<T extends Span>(spans: readonly T[], at: number): T | undefined {
  const next = spans[firstAfter(spans, at)];
  return next && next.start <= at ? next : undefined;
}

/* ---------------------------- Words and sentences ---------------------- */

const INSIDE = "[\\p{L}\\p{M}\\p{N}\\u200B-\\u200D\\u2060\\uFEFF]*";
const PIECE = `(?:\\p{N}+(?:[.,]\\p{N}+)*|\\p{L})${INSIDE}`;
const WORD = new RegExp(`${PIECE}(?:'${PIECE})*`, "gu");

const EMOJI_SOURCE =
  "(?:[0-9#*]\\uFE0F?\\u20E3|\\p{Regional_Indicator}{2}|(?![\\u00A9\\u00AE\\u2122\\u203C\\u2049])\\p{Extended_Pictographic}(?:\\uFE0F|\\u200D\\p{Extended_Pictographic}|[\\u{1F3FB}-\\u{1F3FF}])*)";
export const emoji = (before: string, after: string, flags = "gu") => new RegExp(`${before}(${EMOJI_SOURCE})${after}`, flags);

function readWords(flat: string): DraftWord[] {
  return Array.from(flat.matchAll(WORD), (match) => ({
    key: match[0].toLowerCase().replace(/[\u200B-\u200D\u2060\uFEFF]/g, ""),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** Hides held text from the sentence splitter, except the stop and quote mark it may end on. */
function mask(flat: string, held: readonly Span[]): string {
  let out = "";
  let at = 0;
  for (const { start, end } of held) {
    const tail = /[.!?\u2026]?["']$/.exec(flat.slice(start, end))?.[0] ?? "";
    out += flat.slice(at, start) + "x".repeat(end - start - tail.length) + tail;
    at = end;
  }
  return out + flat.slice(at);
}

const LEADING_EMOJI = emoji("^(?:", "[ \\t]*)+", "u");

function readSentences(flat: string, held: readonly Span[], words: readonly DraftWord[]): Span[] {
  const out: Span[] = [];
  for (const { start, end } of sentences(mask(flat, held))) {
    const last = out.at(-1);
    const sameLine = last !== undefined && !/[\n\r\u2028\u2029]/.test(flat.slice(last.end, start));
    const silent = !touches(words, start, end) && !touches(held, start, end);
    if (silent && sameLine) {
      last.end = end;
      continue;
    }
    // "It's here! 🎉 Doors open at nine": the emoji cheers for what came before it.
    const cheer = sameLine ? (LEADING_EMOJI.exec(flat.slice(start, end))?.[0] ?? "") : "";
    if (cheer) last!.end = start + cheer.trimEnd().length;
    out.push({ start: start + cheer.length, end });
  }
  return out;
}

export function readDraft(text: string): Reading {
  const flat = flatten(text);
  const held = merge([
    ...HELD.flatMap((pattern) => Array.from(flat.matchAll(pattern), (match) => ({ start: match.index, end: match.index + match[0].length }))),
    ...quotesIn(text, flat),
    ...keywordsIn(flat),
  ]);
  const words = readWords(flat);
  return { text, flat, words, held, sentences: readSentences(flat, held, words) };
}

/** Words that sit inside `start` to `end`. */
export function wordsBetween(words: readonly DraftWord[], start: number, end: number): DraftWord[] {
  const out: DraftWord[] = [];
  for (let at = firstAfter(words, start); at < words.length && words[at]!.end <= end; at++) {
    if (words[at]!.start >= start) out.push(words[at]!);
  }
  return out;
}
