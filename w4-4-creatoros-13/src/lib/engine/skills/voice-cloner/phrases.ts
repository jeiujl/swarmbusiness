import {
  BLAND_WORDS,
  COMMAND_VERBS,
  DANGLING_WORDS,
  DISCOURSE_FRAMES,
  FUNCTION_WORDS,
  LEAD_INS,
  STANDALONE_WORDS,
} from "../../lexicons/words";
import { readNumber } from "../../lexicons/numbers";
import { capitalize, median } from "../../text";
import type { PhraseRole, SignaturePhrase } from "../../types";
import type { Corpus, SpokenDoc, SpokenLine } from "./corpus";

/** One place a phrase was said: a transcript and the position of its first word. */
export interface Place {
  doc: number;
  word: number;
}

export interface FoundPhrase extends SignaturePhrase {
  size: number;
  places: readonly Place[];
}

interface Run {
  words: readonly string[];
  places: readonly Place[];
}

const MAX_WORDS = 10;
const MAX_PHRASES = 8;
/** About twenty minutes of talking. A set phrase has shown itself long before that. */
const ENOUGH_TO_HEAR = 3000;

/* ---------------------------- Finding repeats -------------------------- */

/** Every run of words said at least twice. Longer runs grow out of shorter ones that already repeat. */
function repeatedRuns(docs: readonly SpokenDoc[]): Run[] {
  const found: Run[] = [];
  let level = new Map<string, Place[]>();
  const add = (map: Map<string, Place[]>, key: string, place: Place) => {
    const places = map.get(key);
    if (places) places.push(place);
    else map.set(key, [place]);
  };
  docs.forEach((doc, index) => doc.words.slice(0, ENOUGH_TO_HEAR).forEach((word, at) => add(level, word.key, { doc: index, word: at })));

  for (let size = 1; size <= MAX_WORDS && level.size > 0; size++) {
    const longer = new Map<string, Place[]>();
    for (const [key, places] of level) {
      if (places.length < 2) continue;
      found.push({ words: key.split(" "), places });
      for (const place of places) {
        const doc = docs[place.doc]!;
        const next = doc.words[place.word + size];
        // Guessed line breaks don't stop a run, real full stops do.
        if (next && (!doc.punctuated || next.line === doc.words[place.word]!.line)) add(longer, `${key} ${next.key}`, place);
      }
    }
    level = longer;
  }
  return found;
}

/** Nothing but "so", "and" or "okay" stands in front of it. */
function onlyLeadInsBefore(doc: SpokenDoc, line: SpokenLine, at: number): boolean {
  return at - line.from <= 3 && doc.words.slice(line.from, at).every((word) => LEAD_INS.has(word.key));
}

/** True when the phrase starts a thought: first in its line, after "so" or "and", or after a comma. */
function startsThought(doc: SpokenDoc, at: number, size = 0): boolean {
  const line = doc.lines[doc.words[at]!.line]!;
  if (onlyLeadInsBefore(doc, line, at)) return true;
  // "Try it today and thank me tomorrow": a tag at the end of the line counts too.
  if (size > 1 && doc.punctuated && at + size === line.from + line.words.length && /^(?:and|but|so|then)$/.test(doc.words[at - 1]!.key)) return true;
  const gap = doc.text.slice(doc.words[at - 1]!.end, doc.words[at]!.start);
  return /[,;:\u2013\u2014]|\s["'\u201C\u2018(]/.test(gap);
}

function isWholeLine(doc: SpokenDoc, at: number, size: number): boolean {
  const line = doc.lines[doc.words[at]!.line]!;
  return at + size === line.from + line.words.length && doc.words.slice(line.from, at).every((word) => LEAD_INS.has(word.key));
}

const docCount = (places: readonly Place[]) => new Set(places.map((place) => place.doc)).size;

/* ---------------------------- Keeping the useful ones ------------------ */

const OPENING_SO = /^(?:ok|okay|right|alright|well|hey|hi|listen|look|yeah|oh) so$/;
const CLEFT = /\bwhat .+ (?:is|was)$/;

/** "Tell me what" and "save this" are frames people reuse; "one of my favorite" is half a thought. */
function endsCleanly(docs: readonly SpokenDoc[], run: Run): boolean {
  const last = run.words.at(-1)!;
  const phrase = run.words.join(" ");
  if (CLEFT.test(phrase) || OPENING_SO.test(phrase)) return true;
  const isAsk = COMMAND_VERBS.has(run.words[0]!);
  if (DANGLING_WORDS.has(last) && !(isAsk && /^(?:this|that|these|those|it)$/.test(last))) return false;
  if (/^(?:what|how|why)$/.test(last)) return isAsk;
  return run.places.some(({ doc, word }) => {
    const spoken = docs[doc]!;
    const next = spoken.words[word + run.words.length];
    if (!next || next.line !== spoken.words[word]!.line) return true;
    const gap = spoken.text.slice(spoken.words[word + run.words.length - 1]!.end, next.start);
    return /[^\s]/.test(gap) || FUNCTION_WORDS.has(next.key);
  });
}

function isUseful(docs: readonly SpokenDoc[], run: Run, english: boolean): boolean {
  const { words, places } = run;
  const phrase = words.join(" ");
  const anchored = places.filter(({ doc, word }) => startsThought(docs[doc]!, word, words.length));
  const needed = docs.length > 1 ? 2 : 1;
  if (docCount(anchored) < needed || anchored.length < 2) return false;
  if (DISCOURSE_FRAMES.has(phrase)) return true;

  const whole = docCount(anchored.filter(({ doc, word }) => isWholeLine(docs[doc]!, word, words.length))) >= needed;
  if (words.length === 1) {
    const only = words[0]!;
    return whole && (STANDALONE_WORDS.has(only) || !FUNCTION_WORDS.has(only)) && readNumber(words) === null;
  }
  if (whole) return true;
  // The rest leans on English word lists, so other languages stop here.
  if (!english || !endsCleanly(docs, run)) return false;
  if (OPENING_SO.test(phrase)) return true;

  const telling = words.filter((word) => !FUNCTION_WORDS.has(word));
  if (CLEFT.test(phrase)) return words.length >= 4;
  if (COMMAND_VERBS.has(words[0]!)) return words.length >= 3 || !FUNCTION_WORDS.has(words[1]!) || /^(?:this|that|it)$/.test(words[1]!);
  return words.length >= 3 && telling.some((word) => !BLAND_WORDS.has(word));
}

/* ---------------------------- Where it lands --------------------------- */

const ASK = /^(?:(?:so|and|please|now) )?(?:tell|save|send|share|follow|comment|let me know|let us know|drop|tag|message|dm|click|tap|try|go|see you|thanks|thank you|bye|catch you|come back|until next)\b/;
const JUDGEMENT = /\b(?:worth|fact|hype|verdict|skip|buy|keep|bin|pass|fail|winner|loser|rating|score|yes or no|good or bad|out of ten|approved|done|sorted|that's (?:it|that|all)|bottom line)\b/;
const CALLOUT = /^(?:so )?if you\b/;

function roleOf(docs: readonly SpokenDoc[], run: Run, question: boolean): PhraseRole {
  const phrase = run.words.join(" ");
  const places = run.places.filter(({ doc, word }) => startsThought(docs[doc]!, word, run.words.length));
  const share = (test: (place: Place) => boolean) => places.filter(test).length / places.length;

  if (share(({ doc, word }) => docs[doc]!.words[word]!.line === 0) >= 0.5) return "opener";
  if (CALLOUT.test(phrase)) return "other";

  const position = median(places.map(({ doc, word }) => word / Math.max(1, docs[doc]!.words.length - run.words.length)));
  const inLastLines = share(({ doc, word }) => docs[doc]!.lines.length - docs[doc]!.words[word]!.line <= 2) >= 0.5;
  const isCommandLike = COMMAND_VERBS.has(run.words[0]!) && !question;
  if (position >= 0.6 && (ASK.test(phrase) || isCommandLike)) return "closer";
  if (position >= 0.4 && (question || JUDGEMENT.test(phrase))) return "verdict";
  if (position >= 0.7 && /^(?:that's|it's|this is|so that's|and that's)\b/.test(phrase)) return "verdict";
  if (inLastLines && position >= 0.8) return "closer";
  const whole = share(({ doc, word }) => isWholeLine(docs[doc]!, word, run.words.length)) >= 0.5;
  if (whole && /^(?:i|i'm|i've|i'll|trust|believe)\b/.test(phrase)) return "aside";
  if (whole || CLEFT.test(phrase) || DISCOURSE_FRAMES.has(phrase) || /^(?:here's|now|but|and then|so|what)\b/.test(phrase)) return "turn";
  return "other";
}

/* ---------------------------- Writing it down -------------------------- */

/** The words as they were said, tidied only enough to stand on their own. */
function asSaid(doc: SpokenDoc, place: Place, size: number): string {
  const raw = doc.text.slice(doc.words[place.word]!.start, doc.words[place.word + size - 1]!.end);
  return capitalize(raw.replace(/\s+/g, " ").replace(/\bi\b(?=['\u2019 ]|$)/g, "I"));
}

function mostCommon(items: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  const calm = (text: string) => (text.length > 3 && text === text.toUpperCase() ? 0 : 1);
  return [...counts].sort((a, b) => calm(b[0]) - calm(a[0]) || b[1] - a[1])[0]![0];
}

const contains = (longer: readonly string[], shorter: readonly string[]) => ` ${longer.join(" ")} `.includes(` ${shorter.join(" ")} `);

function strength(run: Run): number {
  return docCount(run.places) * 3 + Math.min(run.places.length, 9) / 3 + Math.min(run.words.length, 8) / 4;
}

/** The creator's set phrases, strongest first. */
export function findPhrases(corpus: Corpus, removed: ReadonlySet<string>): FoundPhrase[] {
  const { docs } = corpus;
  const useful = repeatedRuns(docs)
    .filter((run) => isUseful(docs, run, corpus.isEnglish))
    .sort((a, b) => strength(b) - strength(a) || b.words.length - a.words.length);

  const kept: Run[] = [];
  for (const run of useful) {
    if (kept.length >= MAX_PHRASES) break;
    const overlaps = kept.some((other) => contains(other.words, run.words) || contains(run.words, other.words));
    if (!overlaps) kept.push(run);
  }

  return kept
    .map((run) => {
      const size = run.words.length;
      const asked = run.places.filter(({ doc, word }) => {
        const line = docs[doc]!.lines[docs[doc]!.words[word]!.line]!;
        return line.question && word + size === line.from + line.words.length;
      }).length;
      const question = asked * 2 >= run.places.length;
      const first = run.places[0]!;
      const text = mostCommon(run.places.map((place) => asSaid(docs[place.doc]!, place, size)));
      return {
        text: question ? `${text}?` : text,
        role: roleOf(docs, run, question),
        transcripts: docCount(run.places),
        count: run.places.length,
        example: docs[first.doc]!.lines[docs[first.doc]!.words[first.word]!.line]!.text,
        size,
        places: run.places,
      };
    })
    .filter((phrase) => !removed.has(foldPhrase(phrase.text)));
}

/** How two phrases are compared when a creator strikes one off the list. */
export function foldPhrase(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
}
