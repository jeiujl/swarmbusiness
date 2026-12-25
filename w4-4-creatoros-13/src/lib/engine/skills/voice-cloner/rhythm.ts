import { average, median } from "../../text";
import type { VoicePointOfView, VoiceRhythm } from "../../types";
import type { Corpus } from "./corpus";

/** Four words or fewer is a punch. More than eighteen is a long breath. */
export const SHORT_LINE = 4;
const LONG_LINE = 18;
const ENOUGH_LINES = 6;

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;
const inTen = (share: number) => Math.round(share * 10);

function describe(corpus: Corpus, lengths: readonly number[], shortShare: number, longShare: number): string {
  if (lengths.length === 0) return "Nothing to measure yet.";
  if (lengths.length < ENOUGH_LINES) return "Too few sentences to call it a pattern.";
  if (!corpus.punctuated) {
    const joiners = ["and", "so", "but", "then", "because"]
      .map((word) => ({ word, count: corpus.lines.filter((line) => line.words[0]!.key === word).length }))
      .filter(({ count }) => count >= 2)
      .sort((a, b) => b.count - a.count)
      .slice(0, 2)
      .map(({ word }) => `"${word}"`);
    const joined = joiners.length > 0 ? `, joined by ${joiners.join(" and ")}` : "";
    return `One thought runs into the next${joined}. The captions have no full stops, so these lengths are a guess.`;
  }
  const shortOnes =
    inTen(shortShare) >= 10
      ? "Nearly every sentence is four words or fewer."
      : inTen(shortShare) === 0
        ? "Almost none are four words or fewer."
        : `${inTen(shortShare)} in 10 sentences are four words or fewer.`;
  if (shortShare >= 0.55) return `Mostly fragments, with a full sentence when it matters. ${shortOnes}`;
  if (shortShare >= 0.25) {
    let setups = 0;
    let landings = 0;
    lengths.forEach((length, index) => {
      const next = lengths[index + 1];
      if (next === undefined) return;
      if (length <= SHORT_LINE && next > 7) setups++;
      if (length > 7 && next <= SHORT_LINE) landings++;
    });
    return `${setups >= landings ? "Short line, then the point." : "The point, then a short line to land it."} ${shortOnes}`;
  }
  if (longShare >= 0.35) {
    const breather = shortShare > 0 ? ", with a short one now and then to breathe" : "";
    return `Long, finished sentences${breather}. ${inTen(longShare)} in 10 run past eighteen words.`;
  }
  return `Even, middle-length sentences that take one idea at a time. ${shortOnes}`;
}

export function measureRhythm(corpus: Corpus): VoiceRhythm {
  const lengths = corpus.lines.map((line) => line.words.length);
  const share = (test: (length: number) => boolean) => (lengths.length === 0 ? 0 : lengths.filter(test).length / lengths.length);
  const shortShare = share((length) => length <= SHORT_LINE);
  const longShare = share((length) => length > LONG_LINE);
  const questions = corpus.lines.filter((line) => line.question).length;
  return {
    avgWords: round(average(lengths), 1),
    medianWords: median(lengths),
    shortShare: round(shortShare),
    longShare: round(longShare),
    questionShare: lengths.length === 0 ? 0 : round(questions / lengths.length),
    lengths: corpus.docs[0]?.lines.map((line) => line.words.length) ?? [],
    pattern: describe(corpus, lengths, shortShare, longShare),
  };
}

/* ---------------------------- Point of view ---------------------------- */

const FIRST = /^(?:i|me|my|mine|myself|we|us|our|ours|ourselves|(?:i|we)'(?:m|ve|d|ll|re))$/;
const SECOND = /^(?:you|your|yours|yourself|yourselves|you'(?:re|ve|d|ll))$/;

export function measurePointOfView(corpus: Corpus): VoicePointOfView {
  const all = corpus.docs.flatMap((doc) => doc.words);
  const first = all.filter((word) => FIRST.test(word.key)).length;
  const second = all.filter((word) => SECOND.test(word.key)).length;
  const total = first + second;
  if (total === 0) {
    return {
      person: "third",
      firstShare: 0,
      secondShare: 0,
      summary: corpus.words === 0 ? "Nothing to measure yet." : 'Keeps themselves out of it. No "I" and no "you".',
    };
  }
  const firstShare = round(first / total);
  const person = firstShare >= 0.65 ? "first" : firstShare <= 0.35 ? "second" : "mixed";
  const times = (count: number) => ["never", "once", "twice"][count] ?? `${count} times`;
  const summaries = {
    first: `Tells it from their own side: "I" or "my" ${times(first)}, "you" ${times(second)}.`,
    second: `Talks straight to the viewer: "you" ${times(second)}, "I" or "my" ${times(first)}.`,
    mixed: `Says what happened to them, then turns it on you: "I" or "my" ${times(first)}, "you" ${times(second)}.`,
  };
  return { person, firstShare, secondShare: round(1 - firstShare), summary: summaries[person] };
}
