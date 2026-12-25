import { WORDS_PER_MINUTE } from "./rubrics";

/**
 * Text helpers shared by every skill.
 *
 * Results are rendered on the server and again in the browser, so everything
 * here must give the same answer in both. That rules out `Intl`, `toLocale*`,
 * dates and randomness: their output depends on the machine. It also rules out
 * regex lookbehind, which older Safari versions refuse to parse.
 */

/* ---------------------------- Normalising ------------------------------ */

/** Straight quotes, single spaces, no zero-width characters. Keeps line breaks. */
export function normalize(text: string): string {
  return text
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/[\u200B\u200C\u2060\uFEFF]/g, "")
    .replace(/[\u2018\u2019\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201F\u2033]/g, '"')
    .replace(/[\u00A0\u202F\u2009]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Lower case, letters and digits only, for comparing two phrases. */
export function fold(text: string): string {
  return normalize(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}' ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ---------------------------- Words ------------------------------------ */

// A number keeps its separators, letters keep their accents, and invisible
// characters pasted from the web don't split a word in two.
const INSIDE = "[\\p{L}\\p{M}\\p{N}\\u200B-\\u200D\\u2060\\uFEFF]*";
const PIECE = `(?:\\p{N}+(?:[.,]\\p{N}+)*|\\p{L})${INSIDE}`;
const WORD = new RegExp(`${PIECE}(?:['\\u2018\\u2019\\-\\u2010\\u2011]${PIECE})*`, "gu");

/** Words as written. "Here's", "well-known", "3.5" and "1,000" each count as one. */
export function words(text: string): string[] {
  return text.match(WORD) ?? [];
}

export interface WordSpan {
  text: string;
  start: number;
  end: number;
}

/** The same words with their offsets into `text`. */
export function wordSpans(text: string): WordSpan[] {
  return Array.from(text.matchAll(WORD), (match) => ({
    text: match[0],
    start: match.index,
    end: match.index + match[0].length,
  }));
}

export function countWords(text: string): number {
  return words(text).length;
}

/** Characters as a person counts them: one emoji is one or a few, never surrogate halves. */
export function countChars(text: string): number {
  return Array.from(text).length;
}

/* ---------------------------- Sentences -------------------------------- */

export interface Sentence {
  text: string;
  start: number;
  end: number;
}

const LINE_BREAK = /[\n\r\u2028\u2029]/;
/** Stops that are followed by a space: Latin, Arabic, Urdu, Hindi. */
const SPACED_STOP = /[.!?\u2026\u061F\u06D4\u0964]/;
/** Chinese and Japanese stops, which are not. */
const WIDE_STOP = /[\u3002\uFF01\uFF1F]/;
const CLOSING = /["'\u2019\u201D)\]\u300D\u300F]/;

/** Never the end of a sentence. */
const TITLE = /(?:^|[\s(])(?:mr|mrs|ms|dr|prof|st|mt|vs|e\.g|i\.e)\.$/i;
/** The end of a sentence only when a capital follows. */
const SHORTENED = /(?:^|[\s(])(?:etc|approx|jr|sr|fig|inc|ltd|co|dept|est|a\.m|p\.m|u\.s|u\.k)\.$/i;
const NUMBER_SIGN = /(?:^|[\s(])no\.$/i;
const LIST_NUMBER = /^\s*\d{1,2}\.$/;

function endsSentence(text: string, start: number, stopAt: number, stopEnd: number, end: number): boolean {
  if (WIDE_STOP.test(text[stopEnd - 1]!)) return true;
  if (end < text.length && !/\s/.test(text[end]!)) return false;

  const upTo = text.slice(start, end);
  const next = /^[ \t]*(\S)/.exec(text.slice(end, end + 12))?.[1] ?? "";
  const goesOnLower = /\p{Ll}/u.test(next);
  const stops = text.slice(stopAt, stopEnd);

  if (stops === "." && stopEnd === end) {
    if (TITLE.test(upTo) && next) return false;
    if (SHORTENED.test(upTo) && (goesOnLower || /\d/.test(next))) return false;
    if (NUMBER_SIGN.test(upTo) && /\d/.test(next)) return false;
    // "1. The one that writes your emails" is one line of a list.
    if (LIST_NUMBER.test(upTo) && next) return false;
  }
  // "Wait... what" and "'Are you okay?' she asked" both carry on.
  const trailsOff = /^(?:\u2026+|\.{2,})$/.test(stops);
  return !(goesOnLower && (trailsOff || stopEnd < end));
}

/**
 * Splits into sentences with their offsets. Handles "3.5", "e.g.", "?!",
 * ellipses, quotes after the stop, numbered lists and line breaks. Pasted
 * transcripts with no punctuation come back one line at a time.
 */
export function sentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let start = 0;

  const push = (end: number) => {
    const raw = text.slice(start, end);
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed) {
      out.push({ text: trimmed, start: start + lead, end: start + lead + trimmed.length });
    }
    start = end;
  };

  let at = 0;
  while (at < text.length) {
    const char = text[at]!;
    if (LINE_BREAK.test(char)) {
      push(at);
      at++;
      continue;
    }
    if (!SPACED_STOP.test(char) && !WIDE_STOP.test(char)) {
      at++;
      continue;
    }
    let stopEnd = at + 1;
    while (stopEnd < text.length && (SPACED_STOP.test(text[stopEnd]!) || WIDE_STOP.test(text[stopEnd]!))) stopEnd++;
    let end = stopEnd;
    while (end < text.length && CLOSING.test(text[end]!)) end++;
    if (endsSentence(text, start, at, stopEnd, end)) push(end);
    at = end;
  }
  push(text.length);
  return out;
}

/* ---------------------------- Time ------------------------------------- */

/** Seconds to say it out loud, one decimal place. */
export function speakingSeconds(text: string, wordsPerMinute = WORDS_PER_MINUTE): number {
  return Math.round((countWords(text) / wordsPerMinute) * 600) / 10;
}

/** 74 becomes "1:14". */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/* ---------------------------- Numbers ---------------------------------- */

export function clamp(value: number, low = 0, high = 100): number {
  return Math.min(high, Math.max(low, value));
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function average(values: readonly number[]): number {
  return values.length === 0 ? 0 : sum(values) / values.length;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/** 0.38 becomes "38%". */
export function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** Whole numbers with commas, the same on every machine. */
export function thousands(value: number): string {
  const [whole = "0", fraction] = String(value).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${thousands(count)} ${count === 1 ? one : many}`;
}

/* ---------------------------- Ids and picking -------------------------- */

/** Small stable hash (FNV-1a). Same text, same id, on every machine. */
export function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return (value >>> 0).toString(36);
}

/**
 * Id for a piece of generated copy. It includes the text, so an approval or an
 * edit never carries over to a draft that has since been rewritten.
 */
export function draftId(scope: string, text: string): string {
  return `${scope}:${hash(text)}`;
}

/** Picks from a list by position, wrapping round. Use instead of randomness. */
export function pick<T>(items: readonly T[], index: number): T {
  if (items.length === 0) throw new Error("pick() needs at least one item");
  const wrapped = ((index % items.length) + items.length) % items.length;
  return items[wrapped]!;
}

/* ---------------------------- Case ------------------------------------- */

const ALWAYS_CAPITAL = new Set(
  (
    "monday tuesday wednesday thursday friday saturday sunday january february april june july august september " +
    "october november december christmas easter halloween ramadan diwali english spanish french german italian " +
    "chinese japanese korean indian mexican greek british american african asian european london paris " +
    "instagram google canva apple amazon netflix spotify facebook pinterest shopify etsy notion zoom excel"
  ).split(" "),
);

/** Capital first letter, looking past an opening quote. "iPhone" and "[tool name]" stay as they are. */
export function capitalize(text: string): string {
  if (/^["'\u201C\u2018(]*\p{Ll}\p{Lu}/u.test(text)) return text;
  return text.replace(/^(["'\u201C\u2018(]*)(\p{Ll})/u, (_, lead: string, letter: string) => lead + letter.toUpperCase());
}

/** Lower-cases the first letter unless it starts "I", an acronym, or a name we can recognise. */
export function decapitalize(text: string): string {
  const first = /^\p{L}[\p{L}\p{N}]*/u.exec(text)?.[0] ?? "";
  const isName = first === "I" || /^.+\p{Lu}/u.test(first) || /^\p{Lu}\d/u.test(first);
  if (!first || isName || ALWAYS_CAPITAL.has(first.toLowerCase())) return text;
  const [letter = "", ...rest] = Array.from(text);
  return letter.toLowerCase() + rest.join("");
}

/** Drops a trailing full stop so a phrase can sit inside a sentence. */
export function unstop(text: string): string {
  return text.trim().replace(/[.\u2026\s]+$/, "");
}

/** Ends with exactly one stop, keeping "?", "!", ":" and a closing emoji as they are. */
export function stop(text: string): string {
  const trimmed = text.trim().replace(/[\s,;\u2013\u2014-]+$/, "");
  if (!trimmed) return "";
  return /(?:[.!?\u2026:]["'\u2019\u201D)\]]*|\p{Extended_Pictographic}\uFE0F?)$/u.test(trimmed) ? trimmed : `${trimmed}.`;
}

/* ---------------------------- Fact slots ------------------------------- */

/**
 * A place where only the creator knows the answer, written "[tool name]". The
 * writers leave these instead of making something up.
 */
export interface FactSlot {
  /** "[tool name]" */
  token: string;
  /** "tool name" */
  label: string;
  start: number;
  end: number;
}

// A bracket followed by "(" is a Markdown link, not a gap.
const SLOT = /\[([a-z][^\[\]\n]{1,60})\](?!\()/gi;

export function findSlots(text: string): FactSlot[] {
  return Array.from(text.matchAll(SLOT), (match) => ({
    token: match[0],
    label: match[1]!.trim(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

/** Fills in the facts the creator has given so far and leaves the rest visible. */
export function fillSlots(text: string, values: Readonly<Record<string, string>>): string {
  return text.replace(SLOT, (token, label: string) => values[label.trim().toLowerCase()]?.trim() || token);
}
