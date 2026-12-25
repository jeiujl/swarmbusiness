import { WORDS_PER_MINUTE } from "./rubrics";

/**
 * Text helpers shared by every skill.
 *
 * Results are rendered on the server and again in the browser, so everything
 * here must give the same answer in both. That rules out `Intl`, `toLocale*`,
 * dates and randomness: their output depends on the machine.
 */

/* ---------------------------- Normalising ------------------------------ */

/** Straight quotes, single spaces, no zero-width characters. Keeps line breaks. */
export function normalize(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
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
    .replace(/[^\p{L}\p{N}' ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* ---------------------------- Words ------------------------------------ */

const WORD = /[\p{L}\p{N}]+(?:['\u2019\-][\p{L}\p{N}]+)*/gu;

/** Words as written. "Here's", "well-known" and "41" each count as one. */
export function words(text: string): string[] {
  return text.match(WORD) ?? [];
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

const ABBREVIATION = /(?:^|[\s(])(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|e\.g|i\.e|approx|no|fig|inc|ltd|co)\.$/i;

/**
 * Splits into sentences with their offsets. Handles "3.5", "e.g.", "?!",
 * ellipses, quotes after the stop, and line breaks. Pasted transcripts with no
 * punctuation come back one line at a time.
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

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (char === "\n") {
      push(i);
      continue;
    }
    if (!/[.!?\u2026]/.test(char)) continue;

    let end = i + 1;
    while (end < text.length && /[.!?\u2026]/.test(text[end]!)) end++;
    while (end < text.length && /["'\u2019\u201D)\]]/.test(text[end]!)) end++;

    const next = text[end];
    const atBreak = next === undefined || /\s/.test(next);
    const isAbbreviation = char === "." && end === i + 1 && ABBREVIATION.test(text.slice(start, end));
    // "Wait... what" keeps going when the next word is lower case.
    const trailsOff =
      end - i >= 3 && /^\s+\p{Ll}/u.test(text.slice(end, end + 3)) && /^[.\u2026]+$/.test(text.slice(i, i + 3));

    if (atBreak && !isAbbreviation && !trailsOff) {
      push(end);
    }
    i = end - 1;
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

export function capitalize(text: string): string {
  const [first = "", ...rest] = Array.from(text);
  return first.toUpperCase() + rest.join("");
}

/** Lower-cases the first letter unless it starts a name, "I" or an acronym. */
export function decapitalize(text: string): string {
  if (/^(?:I\b|[A-Z][A-Z0-9])/.test(text)) return text;
  const [first = "", ...rest] = Array.from(text);
  return first.toLowerCase() + rest.join("");
}

/** Drops a trailing full stop so a phrase can sit inside a sentence. */
export function unstop(text: string): string {
  return text.trim().replace(/[.\s]+$/, "");
}

/** Ends with exactly one stop, keeping "?" and "!" as they are. */
export function stop(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  return /[.!?\u2026]["')\]]*$/.test(trimmed) ? trimmed : `${trimmed}.`;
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

const SLOT = /\[([a-z][^\[\]\n]{1,60})\]/gi;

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
