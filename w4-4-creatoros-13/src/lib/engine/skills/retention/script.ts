import { readNumber } from "../../lexicons/numbers";
import { capitalize, countWords, wordSpans, words } from "../../text";
import type { Span, VoiceProfile } from "../../types";
import { readCorpus } from "../voice-cloner/corpus";

/** One line of a script: a sentence, or one breath of captions that have no full stops. */
export interface ScriptLine extends Span {
  text: string;
}

export interface Script {
  lines: ScriptLine[];
  isEnglish: boolean;
  /** False for captions with no stops. The line breaks are then a guess, and nothing gets a capital or a stop. */
  isPunctuated: boolean;
}

const NOBODY = { name: "", handle: "" };

export function readScript(text: string, voice?: VoiceProfile): Script {
  const corpus = readCorpus([{ id: "script", title: "", text }], voice?.creator ?? NOBODY);
  const doc = corpus.docs[0];
  const lines = (doc?.lines ?? []).map(({ text: said, start, end }) => ({ text: said, start, end }));
  const isPunctuated = doc?.punctuated ?? true;
  return { lines: isPunctuated ? lines : joinHalves(text, lines), isEnglish: corpus.isEnglish, isPunctuated };
}

const HALF = /^(?:(?:so|and|but|like) )*(?:if|when|because|while|until|every time)\b/i;
const ONE_BREATH = 18;

/** Without full stops, "so if i can do it" and "you can do it" come apart. They're one breath. */
function joinHalves(text: string, lines: readonly ScriptLine[]): ScriptLine[] {
  const out: ScriptLine[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    const fits = last && HALF.test(last.text) && countWords(last.text) <= 7 && countWords(last.text) + countWords(line.text) <= ONE_BREATH;
    if (fits && !/^(?:so|and|but)\b/i.test(line.text)) out[out.length - 1] = { start: last.start, end: line.end, text: text.slice(last.start, line.end) };
    else out.push(line);
  }
  return out;
}

/** Lower-case words with straight apostrophes, for comparing. */
export function keysOf(text: string): string[] {
  return words(text).map((word) =>
    word
      .toLowerCase()
      .replace(/[\u200B-\u200D\u2060\uFEFF]/g, "")
      .replace(/[\u2018\u2019]/g, "'"),
  );
}

/** The same words as one string, which is what the clause patterns are written for. */
export const bare = (text: string) => keysOf(text).join(" ");

/** Every number in a line by value, so "eleven" and "11" are the same fact. "One" is a pronoun more often than a count. */
export function figuresOf(text: string): number[] {
  const keys = keysOf(text);
  const found: number[] = [];
  for (let at = 0; at < keys.length; at++) {
    const number = /^(?:one|a)$/.test(keys[at]!) ? null : readNumber(keys, at);
    if (!number) continue;
    found.push(number.value);
    at += number.length - 1;
  }
  return found;
}

/** The last few words of a line as typed, without the stop. */
export function lastWords(text: string, count: number): string {
  const spans = wordSpans(text);
  const first = spans[Math.max(0, spans.length - count)];
  const last = spans.at(-1);
  if (!first || !last) return "";
  const opening = /["'\u201C\u2018($\u00A3\u20AC]$/.exec(text.slice(0, first.start))?.[0] ?? "";
  return opening + text.slice(first.start, last.end) + (/^["'\u201D\u2019)%]/.exec(text.slice(last.end))?.[0] ?? "");
}

/** Puts a line back in order after words were taken out of it: spaces, commas, a capital and a stop. */
export function tidy(text: string, isPunctuated: boolean): string {
  const clean = text
    .replace(/\s+/g, " ")
    .replace(/ +([,.!?;:])/g, "$1")
    .replace(/^[\s,;:.\u2013\u2014-]+/, "")
    .replace(/,(?:\s*,)+/g, ",")
    .replace(/[\s,;:\u2013\u2014-]+([.!?]|$)/g, "$1")
    .trim();
  if (!clean || !isPunctuated) return clean;
  const stopped = /[.!?\u2026]["'\u201D\u2019)]*$/.test(clean) ? clean : `${clean}.`;
  return capitalize(stopped);
}
