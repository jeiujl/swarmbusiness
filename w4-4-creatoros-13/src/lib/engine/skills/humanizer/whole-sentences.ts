import { COMMON_WORDS, FUNCTION_WORDS } from "../../lexicons/words";
import type { Span } from "../../types";
import type { Draft, NotedEdit } from "./draft";
import { isVerb, standsAlone } from "./grammar";
import { hasFact, isVerdictWord, saysNothing, solidWords } from "./hollow";
import { TIDY } from "./mend";
import { readDraft, wordsBetween, type Reading } from "./read";
import { dropSentences, isCut, isNumbered, keysOf, touchedSentences, type TouchedSentence } from "./touched";

/** Decides which flagged sentences still have something to say, and drops the rest. */

const set = (text: string): ReadonlySet<string> => new Set(text.split(/\s+/).filter(Boolean));

/** Asking the reader for something is worth a line even when the words are plain. */
const ASKS = set("tell send save share comment follow dm message email call book click tap sign order visit join subscribe reply ask read watch download grab register drop get let");
const OWN_STORY = /^(?:i|we|i've|we've|i'd|my)$/;

const isCommonWord = (key: string) => FUNCTION_WORDS.has(key) || COMMON_WORDS.has(key) || /ing$/.test(key);

const REACHES_OUT = set("with by using in for from through at on without into as when while because so that which if than to");

/** "Elevate your mornings and take your kitchen to the next level": orders to be better, with no word on how. */
function isVagueOrder(reading: Reading, sentence: TouchedSentence): boolean {
  const vague = sentence.touches.filter((touch) => touch.vague);
  const first = sentence.words.find((word) => !/^(?:so|and|now|please|just|it's|time|to|ready)$/.test(word.key));
  if (!first || vague[0]?.start !== first.start) return false;
  const orders = reading.flat.slice(first.start, sentence.end).split(/(?:, and|,| and) /i);
  let at = first.start;
  return orders.every((order) => {
    const from = reading.flat.indexOf(order, at);
    at = from + order.length;
    const rest = keysOf(reading, { start: from, end: at });
    return vague.some((touch) => touch.start === from) && !rest.some((key) => REACHES_OUT.has(key));
  });
}

const IS = /^(?:is|are|was|were|been|it's|that's|they're|this's)$/;

/** "This mug is a big help." A verdict, and the evidence never came. */
function isBareVerdict(reading: Reading, sentence: TouchedSentence): boolean {
  const at = sentence.words.findIndex((word) => IS.test(word.key));
  const verb = sentence.words[at];
  if (!verb || at > 9 || sentence.words.length - at > 9) return false;
  // "I've learned that success is about working smart" is at least theirs to say.
  if (sentence.words.slice(0, at).some((word) => OWN_STORY.test(word.key) && word.key !== "my")) return false;
  const praise = { start: verb.end, end: sentence.end };
  const flagged = sentence.touches.filter((touch) => touch.end >= verb.start);
  const isPraise = keysOf(reading, praise).some(isVerdictWord) || flagged.some((touch) => touch.vague);
  return flagged.length > 0 && isPraise && !hasFact(reading, sentence) && saysNothing(reading, praise, { grand: true });
}

/** "Oil the pan" is worth keeping when "and your eggs will thank you" goes. Loose words need one more to count. */
function hasEnoughLeft(reading: Reading, sentence: TouchedSentence): boolean {
  const isWhole = sentence.touches.every((touch) => !isCut(touch)) || standsAlone(sentence.words.map((word) => word.key));
  return solidWords(reading, sentence) >= (isWhole ? 2 : 3);
}

type Fate = "keep" | "drop" | "drop unless needed";

function fateOf(reading: Reading, sentence: TouchedSentence): Fate {
  if (isNumbered(reading, sentence)) return "keep";
  if (hasFact(reading, sentence)) return "keep";
  const { touches } = sentence;
  if (touches.some((touch) => touch.drops === "always")) return "drop";
  if (touches.some((touch) => touch.drops === "when empty") && !hasEnoughLeft(reading, sentence)) return "drop";
  // As an opening line it at least says what the draft is about.
  if (sentence.start > reading.sentences[0]!.start && isVagueOrder(reading, sentence)) return "drop";
  if (!saysNothing(reading, sentence, { grand: true })) return isBareVerdict(reading, sentence) ? "drop unless needed" : "keep";
  const keys = sentence.words.map((word) => word.key);
  const first = keys.find((key) => !/^(?:so|and|but|now|please|just)$/.test(key)) ?? "";
  const isAsk = ASKS.has(first) && !/^(?:get|let)$/.test(first);
  const isStory = keys.some((key, index) => OWN_STORY.test(key) && isVerb(keys[index + 1] ?? ""));
  return isAsk || isStory ? "keep" : "drop";
}

/** "Here's what you get:" has nothing to point at once the list under it is gone. */
function introsOf(reading: Reading, gone: ReadonlySet<number>): number[] {
  return reading.sentences.flatMap((sentence, index) => {
    if (gone.has(index) || !/:$/.test(reading.flat.slice(sentence.start, sentence.end))) return [];
    let next = index + 1;
    const isBlankBefore = (at: number) => at > index + 1 && /\n[ \t]*\n/.test(reading.flat.slice(reading.sentences[at - 1]!.end, reading.sentences[at]!.start));
    while (next < reading.sentences.length && gone.has(next) && !isBlankBefore(next)) next++;
    const listEnded = next === reading.sentences.length || isBlankBefore(next);
    return next > index + 1 && listEnded ? [index] : [];
  });
}

const DETERMINER = /^(?:this|that|these|my|our|the|your)$/;

/** "It's easy to forget": this "it" doesn't stand for anything. */
const EMPTY_IT = /^it(?:'s| is| was) (?:\w+ ){0,2}?(?:easy|hard|important|possible|impossible|worth|time|fine|okay|ok|normal|good|better|best|clear|true|not|no|never|about|when|like|been)\b/i;

/** "This tool is a game-changer. It wrote 30 posts": once the first goes, "it" has to say what it is. */
function handOver(reading: Reading, gone: Span, next: Span): NotedEdit | null {
  const words = wordsBetween(reading.words, gone.start, gone.end);
  const verbAt = words.findIndex((word) => IS.test(word.key));
  const [first] = words;
  if (!first || verbAt < 1 || verbAt > 5 || EMPTY_IT.test(reading.flat.slice(next.start, next.end))) return null;
  const isNamed = /^\p{Lu}/u.test(reading.flat.slice(first.start, first.end)) && !isCommonWord(first.key);
  if (!isNamed && !(verbAt > 1 && DETERMINER.test(first.key))) return null;
  const name = reading.text.slice(first.start, words[verbAt - 1]!.end);
  const pronoun = wordsBetween(reading.words, next.start, next.end)[0];
  const joined = /^(?:it|they)(?:'(s|re|ll|ve))?$/.exec(pronoun?.key ?? "");
  if (!pronoun || !joined) return null;
  const verb = { s: " is", re: " are", ll: " will", ve: " have" }[joined[1] ?? ""] ?? "";
  return { start: pronoun.start, end: pronoun.end, text: name + verb, flagIds: [], ...TIDY };
}

const leansBack = (reading: Reading, sentence: Span | undefined) =>
  sentence !== undefined && keysOf(reading, sentence).slice(0, 10).some((key) => /^(?:it|its|it's|they|them|their|they're)$/.test(key));

/** Drops empty sentences and the intros that led to them, and hands "it" its name back. */
export function dropEmpty(draft: Draft): Draft {
  const reading = readDraft(draft.text);
  const { sentences } = reading;
  const gone = new Set<number>();
  const byStart = new Map(sentences.map((sentence, index) => [sentence.start, index]));
  const maybe: number[] = [];
  for (const sentence of touchedSentences(draft, reading)) {
    const index = byStart.get(sentence.start)!;
    const fate = fateOf(reading, sentence);
    if (fate === "drop") gone.add(index);
    if (fate === "drop unless needed") maybe.push(index);
  }
  const handOverFrom = (index: number) => {
    const next = sentences[index + 1];
    return next && !gone.has(index + 1) ? handOver(reading, sentences[index]!, next) : null;
  };
  for (const index of maybe) {
    const isOnlyLine = sentences.every((_, other) => other === index || gone.has(other));
    const isNeeded = !gone.has(index + 1) && leansBack(reading, sentences[index + 1]) && !handOverFrom(index);
    if (!isOnlyLine && !isNeeded) gone.add(index);
  }
  for (const index of introsOf(reading, gone)) gone.add(index);
  const names = [...gone].flatMap((index) => handOverFrom(index) ?? []);
  return dropSentences(draft, [...gone].map((index) => sentences[index]!), names);
}

