import { EVERYDAY_WORDS } from "@/lib/engine/everyday";
import {
  BRAND_WORDS,
  DESCRIBING_WORDS,
  FILLER_WORDS,
  KIND_WORDS,
  NOT_FOR_SALE,
  NUMBERED,
  PLACE_WORDS,
  SPECIAL_WORDS,
  WANTED_WORDS,
  TRADE_WORDS,
} from "@/lib/engine/lexicon";
import { Speller } from "@/lib/engine/speller";
import { atomize, plain, SPACED, TOUCHING, type Atom } from "@/lib/engine/text";

/**
 * What a word or phrase stands for, as a key that both sides of a match can be
 * compared by: "connector" for a trade word, "@color=black" for an attribute,
 * "#Square D" for a brand, "n:3/4" for a bare number.
 */
export type Meaning = string;

export const attribute = (key: string, value: string | number): Meaning => `@${key}=${value}`;
export const brandKey = (name: string): Meaning => `#${name}`;
export const numberKey = (value: string | number): Meaning => `n:${value}`;

interface Phrase {
  words: string[];
  /** True where the phrase is written without a space: the "r" of "3r". */
  tight: boolean[];
  means: Meaning[];
}

/** Marks that join the parts of one word: "set-screw", "w/ground", "t.stat". */
const JOINERS = new Set(["-", "/", ".", "&", "'"]);
export const isJoiner = (text: string) => JOINERS.has(text);

/** Phrases by their first word, longest first. */
const phrases = new Map<string, Phrase[]>();
const words = new Map<string, Meaning[]>();

function learn(written: string, means: Meaning) {
  const atoms = atomize(plain(written)).filter((atom) => !isJoiner(atom.text));
  if (atoms.length === 1) {
    const known = words.get(written);
    if (known) known.push(means);
    else words.set(written, [means]);
    return;
  }
  const spelled = atoms.map((atom) => atom.text);
  const siblings = phrases.get(spelled[0]) ?? [];
  const same = siblings.find((p) => p.words.join(" ") === spelled.join(" "));
  if (same) {
    same.means.push(means);
    return;
  }
  siblings.push({ words: spelled, tight: atoms.map((a, i) => i > 0 && a.gap === TOUCHING), means: [means] });
  siblings.sort((a, b) => b.words.length - a.words.length);
  phrases.set(spelled[0], siblings);
}

const tradeNames = new Set<string>();

function learnTable(table: string, meaning: (name: string) => Meaning, nameToo: boolean) {
  for (const row of table.trim().split("\n")) {
    const colon = row.indexOf(": ");
    const name = row.slice(0, colon);
    if (nameToo && !name.startsWith("@")) {
      learn(name, meaning(name));
      tradeNames.add(name);
    }
    for (const written of row.slice(colon + 2).split(", ")) learn(written, meaning(name));
  }
}

learnTable(TRADE_WORDS, (name) => name, true);
learnTable(BRAND_WORDS, brandKey, false);

const listOf = (list: string) => new Set(list.trim().split(/\s+/));
const filler = listOf(FILLER_WORDS);
const everyday = listOf(EVERYDAY_WORDS);
export const isFiller = (word: string) => filler.has(word);
/** "She'll", "that's": two everyday words in one. */
const CONTRACTED = /^(?:i|you|he|she|it|we|they|who|that|there|here|what)'(?:ll|d|re|ve|s|m)$/;
export const isEveryday = (word: string) => everyday.has(word) || CONTRACTED.test(word);
const describing = listOf(DESCRIBING_WORDS);
/** Says what an item is like, not what it is. */
export const isDescribing = (word: string) => describing.has(word);
/** A word of the trade, whatever else people use it for: "hard" drawn copper. */
export const isTrade = (word: string) => tradeNames.has(word);
/** The trade has a word for such a thing, whether we stock it or not: "hole saw". */
export const isTradeNoun = (word: string) => tradeNames.has(word) && !describing.has(word);
/** The features a buyer who wants them would mention. */
export const SPECIAL = listOf(SPECIAL_WORDS);
/** What makes an item the wrong one when it is asked for and missing. */
export const ASKED_FOR = new Set([...SPECIAL, ...listOf(WANTED_WORDS)]);

const kindWords = listOf(KIND_WORDS);
const placeWords = listOf(PLACE_WORDS);
/** An everyday word that says which kind of goods, when it stands in front of their name. */
export const isKindWord = (word: string) => kindWords.has(word) || placeWords.has(word);
/** One that only does so in front of a word: "floor box". */
export const isPlaceWord = (word: string) => placeWords.has(word);

const notForSale = listOf(NOT_FOR_SALE);
export const isNotForSale = (word: string) => notForSale.has(word);
const numbered = listOf(NUMBERED);
/** "Van 3", "phase 2": a number behind one of these is a name. */
export const isNumbered = (word: string) => numbered.has(word);

/** Words that end in s and are not plurals. */
const NOT_PLURAL =
  /(?:ss|us|is|gas|canvas|brass|glass|stainless|wireless|less|yes|this|plus|bus|always|hvac)$/;

/** "couplings" as "coupling", "boxes" as "box", "batteries" as "battery". */
export function singular(word: string): string {
  if (word.length < 4 || !word.endsWith("s") || NOT_PLURAL.test(word)) return word;
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  // "contactores", "conectores"
  if (/(?:ch|sh|x|ss|z)es$/.test(word) || (word.length > 7 && word.endsWith("ores"))) return word.slice(0, -2);
  return word.slice(0, -1);
}

/** Everything one word can stand for, or null when the trade table does not list it. */
export const meaningsOf = (word: string): Meaning[] | null =>
  words.get(word) ?? words.get(singular(word)) ?? null;

/** Every single word the trade table knows, for repairing spelling. */
export const tradeVocabulary = (): string[] => [...words.keys()];

/** The words that names of several words are made of, for the same. */
const inPhrases = new Speller([...phrases.values()].flatMap((all) => all.flatMap(({ words: spelled }) => spelled)));
/** This many words of a name are looked at. */
const LONG_NAME = 4;

/** The phrase that starts at an atom with a slip in it: "mud rigns", "pilow blok". */
export function misspeltPhraseAt(atoms: Atom[], at: number): { means: Meaning[]; next: number; read: string } | null {
  const few = atoms.slice(at, at + LONG_NAME).map((atom) => {
    const isFine = atom.kind !== "word" || words.has(atom.text) || isEveryday(atom.text);
    return { ...atom, text: (isFine ? null : inPhrases.correct(atom.text)) ?? atom.text };
  });
  if (few.every(({ text }, i) => text === atoms[at + i].text)) return null;
  const phrase = phraseAt(few, 0, few.length);
  return phrase && { means: phrase.means, next: at + phrase.next, read: few.slice(0, phrase.next).map(({ text }) => text).join(" ") };
}

/** The longest phrase that starts at an atom. */
export function phraseAt(
  atoms: Atom[],
  at: number,
  to: number,
): { means: Meaning[]; next: number } | null {
  const candidates = phrases.get(atoms[at].text);
  if (!candidates) return null;
  for (const { words: spelled, tight, means } of candidates) {
    let j = at + 1;
    let k = 1;
    while (k < spelled.length && j < to) {
      let gap = atoms[j].gap;
      if (gap <= SPACED && isJoiner(atoms[j].text) && j + 1 < to) {
        const after = atoms[j + 1].gap;
        // "set-screw" and "sq. d" are joined. "wire - nut" is not.
        if (gap !== TOUCHING || (after !== TOUCHING && atoms[j].text !== ".")) break;
        j++;
        gap = after;
      }
      // "arc faults", "flame rods", "single gang nail ons": the last word may stand in the plural.
      const same = atoms[j].text === spelled[k] || (k === spelled.length - 1 && spelled[k].length > 1 && atoms[j].text === `${spelled[k]}s`);
      if (!same || gap > (tight[k] ? TOUCHING : SPACED)) break;
      j++;
      k++;
    }
    if (k === spelled.length) return { means, next: j };
  }
  return null;
}
