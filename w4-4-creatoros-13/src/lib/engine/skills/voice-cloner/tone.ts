import { ABSOLUTES, CASUAL_WORDS, DOUBT_WORDS, FORMAL_WORDS, HEDGES, PET_NAMES } from "../../lexicons/words";
import { TONE_AXES } from "../../rubrics";
import { average, clamp, plural } from "../../text";
import type { ToneAxis, ToneAxisId, VoiceHabit, VoiceOverrides } from "../../types";
import { isCommand, type Corpus, type SpokenDoc, type SpokenLine } from "./corpus";
import type { Joke } from "./humor";
import { SHORT_LINE } from "./rhythm";

/**
 * Five axes, each worked out from things you could count with a pencil.
 *
 * Rates are per 100 words. `ramp(x, a, b)` is 0 at a, 1 at b and a straight
 * line between.
 *
 * - Casual   = 50% contractions out of every chance to contract
 *            + 30% ramp(everyday words minus formal words, -2, 3)
 *            + 20% ramp(words per sentence, 20, 7)
 * - Playful  = ramp(3 per joke + 1 per echo, laugh or pet name + 0.5 per "!" or two-way question, 0, 7)
 * - Blunt    = 45% ramp(share of sentences that are plain orders, 0, 0.35)
 *            + 30% ramp(absolute words, 0, 3)
 *            + 25% ramp(softening words, 2.5, 0)
 * - Skeptical = ramp(checking and doubting words, 0, 5)
 * - Punchy   = 60% ramp(share of sentences with four words or fewer, 0, 0.5)
 *            + 40% ramp(words per sentence, 18, 6)
 *
 * With fewer than `ENOUGH_WORDS` words a few counts swing wildly, so the result
 * is pulled towards the middle in proportion.
 */
const ENOUGH_WORDS = 120;

export function ramp(value: number, from: number, to: number): number {
  return clamp((value - from) / (to - from), 0, 1);
}

const CONTRACTION =
  /^(?:\p{L}+n't|\p{L}+'(?:m|re|ve|ll|d)|(?:it|that|there|here|what|who|he|she|how|where|when|let|why|everyone|nobody)'s|gonna|wanna|gotta|dunno|lemme|gimme|innit|y'all)$/u;
const SPELLED_OUT = new Set(
  (
    "do not,does not,did not,is not,are not,was not,were not,will not,would not,could not,should not,have not,has not,had not,can not," +
    "it is,that is,there is,here is,what is,who is,he is,she is,i am,you are,we are,they are,i will,you will,it will,we will,they will," +
    "i would,you would,we would,they would,you have been,i have been,let us"
  ).split(","),
);
const LAUGH = /\p{Extended_Pictographic}|\b(?:haha+|lol|lmao)\b/giu;
const SOFT_ORDER = /\b(?:please|patient|kind|gentle|gently|yourself|maybe|perhaps)\b/;

const LIKE_AS_FILLER = /^(?:are|is|was|were|have|has|had|been|got|and|just|there's|it's|i'm|for)$/;

const said = (line: SpokenLine) => line.words.map((word) => word.key).join(" ");

function spelledOut(line: SpokenLine): string[] {
  const found: string[] = [];
  line.words.forEach((word, at) => {
    const next = line.words[at + 1];
    if (word.key === "cannot") found.push("cannot");
    if (!next) return;
    const pair = `${word.key} ${next.key}`;
    // "Because it is." can't be shortened, so it says nothing about formality.
    if (SPELLED_OUT.has(pair) && at + 2 < line.words.length) found.push(pair);
  });
  return found;
}

function everydayWords(doc: SpokenDoc): string[] {
  return doc.words.flatMap((word, at) => {
    if (CASUAL_WORDS.has(word.key)) return [word.key];
    const filler = word.key === "like" && LIKE_AS_FILLER.test(doc.words[at - 1]?.key ?? "");
    return filler ? ["like"] : [];
  });
}

/** "Hello my loves", "ok besties": a pet name for the viewer, not the word in any other use. */
function addressesIn(doc: SpokenDoc): string[] {
  return doc.words.flatMap((word, at) => {
    if (!PET_NAMES.has(word.key)) return [];
    const before = doc.words[at - 1]?.key ?? "";
    const isGreeting = /^(?:hi|hello|hey|hola|morning|my|mi|ok|okay|alright|right|thanks|bye|love|you|yes|no|sorry|listen)$/.test(before);
    const setApart = /[,.!?]/.test(doc.text.slice(doc.words[at - 1]?.end ?? 0, word.start)) && /[,.!?]/.test(doc.text[word.end] ?? "");
    return isGreeting || setApart ? [word.key] : [];
  });
}

/** `such as "okay" and "guy"`, most used first. */
function samples(items: readonly string[], limit = 2): string {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([word]) => `"${word.replace(/^i\b/, "I")}"`);
  const last = top.pop();
  if (!last) return "";
  return ` such as ${top.length > 0 ? `${top.join(", ")} and ` : ""}${last}`;
}

interface Measured {
  raw: number;
  evidence: string;
}

function measure(corpus: Corpus, jokes: readonly Joke[], habits: readonly VoiceHabit[]): Record<ToneAxisId, Measured> {
  const { docs, lines } = corpus;
  const words = docs.flatMap((doc) => doc.words.map((word) => word.key));
  const per100 = (count: number) => (words.length === 0 ? 0 : (count / words.length) * 100);
  const lengths = lines.map((line) => line.words.length);
  const wordsPerLine = average(lengths);
  const inWords = `in ${plural(words.length, "word")}`;

  const contractions = words.filter((word) => CONTRACTION.test(word));
  const long = lines.flatMap(spelledOut);
  const everyday = docs.flatMap(everydayWords);
  const formal = words.filter((word) => FORMAL_WORDS.has(word));
  const casual =
    0.5 * ((contractions.length + 1) / (contractions.length + long.length + 2)) +
    0.3 * ramp(per100(everyday.length - formal.length), -2, 3) +
    0.2 * ramp(wordsPerLine, 20, 7);

  const echoes = lines.length === 0 ? 0 : habits.some((habit) => habit.id === "echo") ? countEchoes(corpus) : 0;
  const laughs = docs.flatMap((doc) => doc.text.match(LAUGH) ?? []).length;
  const exclaims = Math.min(6, docs.flatMap((doc) => doc.text.match(/!/g) ?? []).length);
  const twoWay = lines.filter((line) => line.question && /\bor\b/.test(said(line))).length;
  const petNames = docs.flatMap(addressesIn);
  const playful = ramp(per100(3 * jokes.length + echoes + laughs + petNames.length + 0.5 * (exclaims + twoWay)), 0, 7);

  const orders = lines.filter((line) => isCommand(line) && !SOFT_ORDER.test(said(line)));
  const absolutes = words.filter((word) => ABSOLUTES.has(word));
  const hedges = words.filter((word) => HEDGES.has(word));
  const blunt =
    0.45 * ramp(lines.length === 0 ? 0 : orders.length / lines.length, 0, 0.35) +
    0.3 * ramp(per100(absolutes.length), 0, 3) +
    0.25 * ramp(per100(hedges.length), 2.5, 0);

  const doubts = words.filter((word) => DOUBT_WORDS.has(word));
  const skeptical = ramp(per100(doubts.length), 0, 5);

  const short = lengths.filter((length) => length <= SHORT_LINE).length;
  const punchy = 0.6 * ramp(lines.length === 0 ? 0 : short / lines.length, 0, 0.5) + 0.4 * ramp(wordsPerLine, 18, 6);

  const perLine = `${wordsPerLine.toFixed(1)} words a sentence`;
  return {
    casual: {
      raw: casual,
      evidence: `${plural(contractions.length, "contraction")} against ${long.length} spelled out${samples(long, 1)}, and ${plural(everyday.length, "everyday word")}${samples(everyday)}, ${inWords}.`,
    },
    playful: {
      raw: playful,
      evidence: `${plural(jokes.length, "joke or odd comparison", "jokes or odd comparisons")}${petNames.length > 0 ? `, ${plural(petNames.length, "pet name")}${samples(petNames)},` : ""} and ${plural(echoes, "echoed word")} ${inWords}.`,
    },
    blunt: {
      raw: blunt,
      evidence: `${plural(orders.length, "plain order")} in ${plural(lines.length, "sentence")}, ${plural(absolutes.length, "absolute")}${samples(absolutes)}, and ${plural(hedges.length, "softener")}${samples(hedges)}.`,
    },
    skeptical: {
      raw: skeptical,
      evidence: `${plural(doubts.length, "word")} that ${doubts.length === 1 ? "checks or doubts" : "check or doubt"}${samples(doubts, 3)}, ${inWords}.`,
    },
    punchy: {
      raw: punchy,
      evidence: `${short} of ${plural(lines.length, "sentence")} ${short === 1 ? "has" : "have"} four words or fewer, ${perLine}${corpus.punctuated ? "" : ", guessed from captions with no full stops"}.`,
    },
  };
}

/** The same words landing again, counted across every transcript. */
function countEchoes(corpus: Corpus): number {
  let count = 0;
  for (const doc of corpus.docs) {
    doc.lines.forEach((line, at) => {
      const previous = doc.lines[at - 1];
      if (!previous || line.question || line.words.length > SHORT_LINE) return;
      const before = new Set(previous.words.filter((word) => word.key.length > 2).map((word) => word.key));
      if (line.words.some((word) => before.has(word.key) && !/^(?:the|and|you|was|are|for|that|this)$/.test(word.key))) count++;
    });
  }
  return count;
}

export function measureTone(
  corpus: Corpus,
  jokes: readonly Joke[],
  habits: readonly VoiceHabit[],
  overrides: VoiceOverrides["tone"] = {},
): ToneAxis[] {
  const found = measure(corpus, jokes, habits);
  const trust = corpus.isEnglish ? clamp(corpus.words / ENOUGH_WORDS, 0, 1) : 0;
  return TONE_AXES.map((axis) => {
    const measured = Math.round(50 + (found[axis.id].raw * 100 - 50) * trust);
    const chosen = overrides[axis.id];
    const overridden = typeof chosen === "number" && Number.isFinite(chosen);
    return {
      ...axis,
      measured,
      value: overridden ? Math.round(clamp(chosen)) : measured,
      overridden,
      evidence: evidenceFor(corpus, found[axis.id].evidence, trust),
    };
  });
}

function evidenceFor(corpus: Corpus, counted: string, trust: number): string {
  if (corpus.words === 0) return "Nothing to count yet.";
  if (!corpus.isEnglish) return "Not measured: the word lists only know English.";
  return trust < 1 ? `${counted} That's too little to lean on, so this stays near the middle.` : counted;
}
