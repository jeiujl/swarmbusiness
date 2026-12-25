import { COMMON_WORDS, FLAVOR_WORDS, FUNCTION_WORDS, PET_NAMES, SPOKEN_WORDS } from "../../lexicons/words";
import { readNumber } from "../../lexicons/numbers";
import type { VocabularyTerm } from "../../types";
import type { Corpus } from "./corpus";
import type { FoundPhrase } from "./phrases";

const MAX_TOPIC = 12;
const MAX_FLAVOR = 8;

/** "Tomatoes" and "tomato" are one word for counting. */
export function stem(word: string): string {
  if (word.length < 4) return word;
  if (/ies$/.test(word) && word.length > 4) return `${word.slice(0, -3)}y`;
  if (/(?:ss|us|is)$/.test(word)) return word;
  if (/(?:oes|ses|xes|zes|ches|shes)$/.test(word)) return word.slice(0, -2);
  return word.replace(/s$/, "");
}

/** What "sleeping", "asleep" and "photographed" might be a form of. */
function baseForms(root: string): string[] {
  const cut = /^(.{3,}?)(?:ing|ed|er)$/.exec(root)?.[1];
  const bases = cut ? [cut, `${cut}e`, cut.replace(/(.)\1$/, "$1")] : [];
  return /^a.{4,}$/.test(root) ? [...bases, root.slice(1)] : bases;
}

interface Tally {
  count: number;
  docs: Set<number>;
  /** Lower-case forms and how often each was said. */
  forms: Map<string, number>;
  /** How it was typed, for names: "Lightroom", "SPF". */
  typed: Map<string, number>;
  first: number;
}

function isTopical(word: string): boolean {
  return (
    word.length >= 3 &&
    !FUNCTION_WORDS.has(word) &&
    !COMMON_WORDS.has(word) &&
    !FLAVOR_WORDS.has(word) &&
    !SPOKEN_WORDS.has(word) &&
    !PET_NAMES.has(word) &&
    !/['\d]/.test(word) &&
    readNumber([word]) === null
  );
}

const mostSaid = (forms: ReadonlyMap<string, number>) => [...forms].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)[0]![0];
const bump = (map: Map<string, number>, key: string, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

/** Every word worth a look, grouped by stem, in the order it was first said. */
function tally(corpus: Corpus, keep: (word: string, doc: number, at: number) => boolean): Tally[] {
  const found = new Map<string, Tally>();
  let position = 0;
  corpus.docs.forEach((doc, index) => {
    doc.words.forEach(({ key, start, end, line }, at) => {
      position++;
      if (!keep(key, index, at)) return;
      const root = stem(key);
      const entry = found.get(root) ?? { count: 0, docs: new Set(), forms: new Map(), typed: new Map(), first: position };
      entry.count++;
      entry.docs.add(index);
      bump(entry.forms, key);
      const opensLine = doc.lines[line]!.from === at;
      if (!opensLine) bump(entry.typed, doc.text.slice(start, end));
      found.set(root, entry);
    });
  });
  return mergeForms(found);
}

/** Folds "sleeping" into "sleep" when both were said. */
function mergeForms(found: Map<string, Tally>): Tally[] {
  for (const [root, entry] of found) {
    const base = baseForms(root).map((form) => found.get(form)).find((other) => other !== undefined && other !== entry);
    if (!base) continue;
    base.count += entry.count;
    base.first = Math.min(base.first, entry.first);
    entry.docs.forEach((doc) => base.docs.add(doc));
    found.delete(root);
  }
  return [...found.values()];
}

/** Word positions that belong to a set opener or closer, or to the creator's own name. Neither is a subject. */
function ritualPlaces(corpus: Corpus, phrases: readonly FoundPhrase[]): ReadonlySet<string> {
  const places = new Set<string>();
  for (const { role, places: spots, size } of phrases) {
    if (role !== "opener" && role !== "closer") continue;
    for (const { doc, word } of spots) for (let at = word; at < word + size; at++) places.add(`${doc}:${at}`);
  }
  return places;
}

export function findVocabulary(
  corpus: Corpus,
  nicheWords: ReadonlySet<string>,
  phrases: readonly FoundPhrase[] = [],
  creatorName = "",
): VocabularyTerm[] {
  if (!corpus.isEnglish) return [];
  const isNiche = (word: string) => nicheWords.has(word) || nicheWords.has(stem(word));
  const names = new Set(creatorName.toLowerCase().split(/[^\p{L}'-]+/u));
  const ritual = ritualPlaces(corpus, phrases);

  const topic = tally(corpus, (word, doc, at) => {
    // "AI" is two letters and still a subject.
    if (isNiche(word) || word === "ai") return !FUNCTION_WORDS.has(word) && word.length > 1;
    return isTopical(word) && !names.has(word) && !ritual.has(`${doc}:${at}`);
  })
    .map((entry) => ({ entry, inNiche: [...entry.forms.keys()].some(isNiche) }))
    .filter(({ entry, inNiche }) => entry.count >= 2 || inNiche)
    .map(({ entry, inNiche }) => ({ entry, weight: entry.count * 1.2 + entry.docs.size / 2 + (inNiche ? 1 : 0) }))
    .sort((a, b) => b.weight - a.weight || a.entry.first - b.entry.first)
    .slice(0, MAX_TOPIC)
    .map(({ entry }) => ({ word: display(entry), count: entry.count, kind: "topic" as const }));

  const flavor = tally(corpus, (word) => FLAVOR_WORDS.has(word) || SPOKEN_WORDS.has(word))
    .sort((a, b) => b.count + b.docs.size - (a.count + a.docs.size) || a.first - b.first)
    .slice(0, MAX_FLAVOR)
    .map((entry) => ({ word: mostSaid(entry.forms), count: entry.count, kind: "flavor" as const }));

  return [...topic, ...flavor];
}

const ACRONYMS = new Set(["ai", "seo", "adhd", "spf", "diy", "bbq", "hrt", "pcos", "cv", "vat", "ibs", "hiit"]);

/** "SPF" and "Lightroom" keep the capitals they were typed with. Everything else is lower case. */
function display(entry: Tally): string {
  const word = mostSaid(entry.forms);
  if (ACRONYMS.has(word)) return word.toUpperCase();
  const typed = entry.typed.size > 0 ? mostSaid(entry.typed) : word;
  return /\p{Lu}/u.test(typed) && typed.toLowerCase() === word && !/^\p{Lu}{4,}$/u.test(typed) ? typed : word;
}
