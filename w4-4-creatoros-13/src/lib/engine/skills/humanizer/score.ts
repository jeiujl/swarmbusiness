import { average, countWords, plural } from "../../text";
import type { TellFlag } from "../../types";
import { hasFact, saysNothing } from "./hollow";
import { ANOTHER_WORD, OWN_WORDS } from "./match";
import { readDraft, touches, wordsBetween, type Reading } from "./read";

/**
 * Naturalness, 0 to 100. The same sum the /de-ai-humanizer skill does by hand:
 *
 *   start at 100
 *   - 8 for each strong tell, 4 for each mild one
 *   - 10 if five or more sentences are all about one length
 *   - 10 if there is nothing in it to count or picture
 *   and never below 5
 *
 * 100 means none of the known tells are there. It doesn't mean the copy is good.
 */
const STRONG = 8;
const MILD = 4;
const ONE_LENGTH = 10;
const NOTHING_TO_PICTURE = 10;
const FLOOR = 5;

/** Fewer sentences than this can't show a rhythm, good or bad. */
const ENOUGH_SENTENCES = 5;
const ENOUGH_WORDS = 12;

function allOneLength(reading: Reading): boolean {
  const lengths = reading.sentences.map(({ start, end }) => wordsBetween(reading.words, start, end).length).filter((length) => length > 0);
  if (lengths.length < ENOUGH_SENTENCES) return false;
  const usual = average(lengths);
  return lengths.every((length) => Math.abs(length - usual) <= Math.max(1, usual * 0.15));
}

function nothingToPicture(reading: Reading): boolean {
  const whole = { start: 0, end: reading.text.length };
  return reading.words.length >= ENOUGH_WORDS && !hasFact(reading, whole) && saysNothing(reading, whole);
}

export function naturalness(text: string, flags: readonly TellFlag[]): number {
  if (countWords(text) === 0) return 100;
  const reading = readDraft(text);
  const strong = flags.filter((flag) => flag.severity === "strong").length;
  const lost =
    strong * STRONG +
    (flags.length - strong) * MILD +
    (allOneLength(reading) ? ONE_LENGTH : 0) +
    (nothingToPicture(reading) ? NOTHING_TO_PICTURE : 0);
  return Math.max(FLOOR, 100 - lost);
}

/* ---------------------------- What only the creator can add ------------ */

/** A claim with no evidence, and the question that would fix it. */
const CLAIMS: readonly (readonly [RegExp, string])[] = [
  [/\b(?:sav(?:e|es|ed|ing) (?:(?:you|me|us|people) )?(?:so much |a lot of |lots of |tons of |loads of |hours of )?(?:time|money|effort|energy|hours))\b/i, "how much? One number would do more than the claim"],
  [/\b(?:a big help|helps? a lot|really helps?|makes? a difference|made a difference)\b/i, "with what? Say what changed"],
  [/\b(?:gets?|getting|got) better\b(?! at| as| with| after| from)/i, "at what, and how would someone notice?"],
  [/\b(?:(?:more|better|higher|bigger|faster) (?:engagement|reach|sales|results?|followers|views|growth|conversions?|revenue|leads|traffic|replies))\b/i, "how much more, and over how long?"],
  [/\b(?:(?:improv|boost|grow|increas|maximi[sz])(?:e|es|ed|s|ing)? (?:your|their|my|our) (?:(?!(?:with|by|and|in|for|to|on|at|from)\b)[\w-]+(?: (?!(?:with|by|and|in|for|to|on|at|from|is|are)\b)[\w-]+)?))\b/i, "how, and by how much?"],
  [/\b(?:(?:studies|research|experts?|science|data) (?:show|shows|say|says|agree|prove|proves|suggests?))\b/i, "which one? Name it or cut it"],
  [/\b\d+(?:\.\d+)?(?:%| percent) of (?:all )?(?:people|consumers|customers|users|marketers|businesses|brands|creators|women|men|adults|parents|teams|companies|buyers|shoppers|employees|millennials|founders|readers|viewers)\b/i, "whose number is that? Add the source or cut it"],
  [/\b(?:everyone|everybody|people) (?:is |are )?(?:love|loves|loving|talking about|raving about|obsessed with|asking for)\b/i, "who? One name or one quote beats everyone"],
  [/\b(?:thousands|hundreds|millions|tons|loads|countless) of [\w-]+/i, "roughly how many?"],
  [/\b(?:in no time|overnight|instantly|in seconds)\b(?! oats)/i, "how long did it take you?"],
  [/\b(?:proven|guaranteed|trusted by|award-winning|best-selling|expert-approved)\b/i, "what is the proof?"],
  [/\bthe best [\w-]+(?: [\w-]+)? (?:on the market|out there|available|you can (?:buy|get))\b/i, "compared with what?"],
];
const MAX_CLAIMS = 4;

function openClaims(reading: Reading): string[] {
  const found: { at: number; text: string }[] = [];
  for (const [pattern, question] of CLAIMS) {
    for (const sentence of reading.sentences) {
      const text = reading.flat.slice(sentence.start, sentence.end);
      const match = pattern.exec(text);
      // A number answers the question, unless the number is the question.
      if (!match || (/\d/.test(text) && !/\d/.test(match[0]))) continue;
      const at = sentence.start + match.index;
      if (touches(reading.held, at, at + match[0].length)) continue;
      found.push({ at, text: `"${match[0]}": ${question}.` });
      // One example of each kind is enough to get the idea across.
      break;
    }
  }
  return found.sort((a, b) => a.at - b.at).slice(0, MAX_CLAIMS).map((item) => item.text.replace(/\?\.$/, "?"));
}

/** Left when a draft was stock phrases from end to end. */
export const NOTHING_LEFT = "[one thing that happened, in your own words]";

/** What the rules can't fix: vague claims, gaps, and copy with nothing in it. */
export function whatIsMissing(before: string, after: string, flags: readonly TellFlag[]): string[] {
  if (countWords(before) === 0) return [];
  if (after === NOTHING_LEFT) {
    return ["Every line was a stock phrase, so nothing was worth keeping. Start from one thing you did, made or counted, and there's a post in it."];
  }
  const reading = readDraft(after);
  const gaps = flags
    .filter((flag) => flag.replacement === ANOTHER_WORD || flag.replacement === OWN_WORDS)
    .map((flag) =>
      flag.category === "avoid-list"
        ? `"${flag.text}" is on your avoid list. Fill the gap with what you'd say.`
        : `Every plain word for "${flag.text}" is on your avoid list. Fill the gap with what you'd say.`,
    );
  const empty = nothingToPicture(reading) ? ["Nothing here can be counted or pictured. Add one real detail: a number, a name, a day."] : [];
  const even = allOneLength(reading) ? ["Every sentence is about the same length. Cut one short."] : [];
  return [...new Set([...gaps, ...openClaims(reading), ...empty, ...even])];
}

/** "7 phrases changed, 23 words cut." */
export function summarize(flags: readonly TellFlag[], wordsBefore: number, wordsAfter: number): string {
  if (flags.length === 0) return wordsBefore === 0 ? "Nothing to read yet." : "No machine tells found, so nothing was changed.";
  const cut = wordsBefore - wordsAfter;
  const length = cut > 0 ? `${plural(cut, "word")} cut` : cut < 0 ? `${plural(-cut, "word")} longer` : "the same length";
  return `${plural(flags.length, "phrase")} changed, ${length}.`;
}
