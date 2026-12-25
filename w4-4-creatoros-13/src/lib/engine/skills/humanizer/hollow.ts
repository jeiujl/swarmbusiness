import { HOLLOW_WORDS, PRAISE_ORDER } from "../../lexicons/ai-tells";
import { readNumber } from "../../lexicons/numbers";
import { FUNCTION_WORDS, LEAD_INS } from "../../lexicons/words";
import type { Span } from "../../types";
import { touches, wordsBetween, type DraftWord, type Reading } from "./read";

/**
 * The big claim in "it's not just coffee, it's a ___". These nouns sound like
 * an arrival and could be said of anything.
 */
const GRAND_WORDS: ReadonlySet<string> = new Set(
  (
    "movement mindset lifestyle revolution statement philosophy commitment promise culture legacy vibe necessity superpower partner companion " +
    "investment masterpiece art artform celebration ritual tradition love letter mission calling heart soul state being feeling memories memory " +
    "moment moments magic luxury routine essential habit force foundation cornerstone gateway key bridge catalyst engine secret weapon standard"
  ).split(" "),
);

const isNumber = (key: string) => /\d/.test(key) || (key !== "one" && readNumber([key]) !== null);

/** Something a reader could check: a number, a name, a link, a quote. */
export function hasFact(reading: Reading, { start, end }: Span): boolean {
  if (touches(reading.held, start, end)) return true;
  return wordsBetween(reading.words, start, end).some((word, index) => {
    if (isNumber(word.key)) return true;
    const isName = index > 0 && /^\p{Lu}\p{Ll}/u.test(reading.flat.slice(word.start, word.end)) && !/^i(?:'|$)/.test(word.key);
    return isName && !startsSentence(reading, word) && !isShoutedLine(reading, start, end);
  });
}

function startsSentence({ flat }: Reading, word: DraftWord): boolean {
  return /(?:^|[.!?\u2026:\n])["'(]?\s*$/.test(flat.slice(Math.max(0, word.start - 4), word.start));
}

/** In A Headline Like This, capitals don't mean names. */
function isShoutedLine(reading: Reading, start: number, end: number): boolean {
  const long = wordsBetween(reading.words, start, end).filter((word) => word.key.length > 3);
  const capitals = long.filter((word) => /^\p{Lu}/u.test(reading.flat.slice(word.start, word.end)));
  return long.length > 1 && capitals.length / long.length > 0.6;
}

const VERDICT_WORDS: ReadonlySet<string> = new Set([
  ...PRAISE_ORDER,
  ..."important essential necessary vital big huge great greater good best top right perfect help helps helping useful real true amazing incredible everything".split(" "),
]);

/** Praise, or one of the nouns people reach for when they want applause. */
export const isVerdictWord = (key: string) => VERDICT_WORDS.has(key) || GRAND_WORDS.has(key);

const isHollow = (key: string) => FUNCTION_WORDS.has(key) || HOLLOW_WORDS.has(key) || LEAD_INS.has(key);

/** How many words in it are about something in particular. */
export function solidWords(reading: Reading, { start, end }: Span): number {
  return wordsBetween(reading.words, start, end).filter(({ key }) => !isHollow(key) && !GRAND_WORDS.has(key)).length;
}

/** True when every word could be about anything at all. */
export function saysNothing(reading: Reading, span: Span, { grand = false } = {}): boolean {
  if (touches(reading.held, span.start, span.end)) return false;
  return wordsBetween(reading.words, span.start, span.end).every(({ key }) => !isNumber(key) && (isHollow(key) || (grand && GRAND_WORDS.has(key))));
}
