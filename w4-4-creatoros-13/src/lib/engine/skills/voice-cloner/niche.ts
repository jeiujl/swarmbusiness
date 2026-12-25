import { HOLLOW_WORDS } from "../../lexicons/ai-tells";
import { NICHES, type Niche } from "../../lexicons/niches";
import { fold, sum } from "../../text";
import type { VocabularyTerm, VoiceNiche, VoiceOverrides } from "../../types";
import type { Audience } from "./audience";
import type { Corpus } from "./corpus";
import { stem } from "./vocabulary";

/** Fewer words than this can't settle on a subject. */
const ENOUGH_WORDS = 40;
/** What one niche needs before it gets to be the label: two sure words, or one with company. */
const ENOUGH_SCORE = 4.5;
const ENOUGH_TERMS = 3;
/** With no sure word at all, this many hints have to point the same way. */
const ENOUGH_HINTS = 5;
const MAX_KEYWORDS = 8;

interface Found {
  niche: Niche;
  score: number;
  /** Different words that pointed here. */
  strong: number;
  terms: number;
}

type Counts = ReadonlyMap<string, { count: number; docs: number }>;

/** "Squats" and "squat" are the same subject. */
const root = (term: string) => term.split(" ").map(stem).join(" ");

const roots = new Map(NICHES.map((niche) => [niche, { strong: new Set([...niche.strong].map(root)), weak: new Set([...niche.weak].map(root)) }]));
const listed: ReadonlySet<string> = new Set(
  NICHES.flatMap((niche) => [...niche.strong, ...niche.weak, ...niche.angles.flatMap((angle) => [...angle.when])]).map(root),
);

/**
 * Counts of every listed word, pair and triple, so "real estate" can be looked
 * up like "garlic". The title they gave a transcript counts as one more thing
 * they said.
 */
function countTerms(corpus: Corpus): Counts {
  const counts = new Map<string, { count: number; docs: number }>();
  for (const doc of corpus.docs) {
    const inDoc = new Map<string, number>();
    const title = fold(doc.title).split(" ").filter(Boolean);
    for (const said of [doc.words.map((word) => stem(word.key)), title.map(stem)]) {
      said.forEach((key, at) => {
        for (const term of [key, `${key} ${said[at + 1]}`, `${key} ${said[at + 1]} ${said[at + 2]}`]) {
          if (listed.has(term)) inDoc.set(term, (inDoc.get(term) ?? 0) + 1);
        }
      });
    }
    for (const [term, count] of inDoc) {
      const entry = counts.get(term) ?? { count: 0, docs: 0 };
      counts.set(term, { count: entry.count + count, docs: entry.docs + 1 });
    }
  }
  return counts;
}


function scoreNiche(niche: Niche, counts: Counts): Found {
  const terms = roots.get(niche)!;
  const strong = [...terms.strong].flatMap((term) => counts.get(term) ?? []);
  const weak = [...terms.weak].flatMap((term) => (terms.strong.has(term) ? [] : (counts.get(term) ?? [])));
  const sure = sum(strong.map((hit) => 2 + Math.min(hit.count, 4) + 1.5 * (hit.docs - 1)));
  const hints = sum(weak.map((hit) => 0.5 + 0.25 * Math.min(hit.count, 4) + 0.5 * (hit.docs - 1)));
  const score = strong.length === 0 ? hints : sure + Math.min(hints, sure * 1.5);
  return { niche, score, strong: strong.length, terms: strong.length + weak.length };
}

function isSettled({ score, strong, terms }: Found): boolean {
  if (strong === 0) return terms >= ENOUGH_HINTS;
  return score >= ENOUGH_SCORE && (strong >= 2 || terms >= ENOUGH_TERMS);
}

export interface NicheMatch {
  niche: Niche | null;
  label: string;
  search: readonly string[];
  /** Every word that belongs to the niche, for picking out topic words. */
  words: ReadonlySet<string>;
}

const NO_MATCH: NicheMatch = { niche: null, label: "", search: [], words: new Set() };

export function matchNiche(corpus: Corpus): NicheMatch {
  if (!corpus.isEnglish || corpus.words < ENOUGH_WORDS) return NO_MATCH;
  const counts = countTerms(corpus);
  const best = NICHES.map((niche) => scoreNiche(niche, counts)).filter(isSettled).sort((a, b) => b.score - a.score)[0];
  if (!best) return NO_MATCH;

  const { niche } = best;
  const angle = niche.angles
    .map((item) => ({ item, hits: [...item.when].reduce((total, term) => total + (counts.get(root(term))?.count ?? 0), 0) }))
    .filter(({ hits }) => hits >= 2)
    .sort((a, b) => b.hits - a.hits)[0]?.item;
  return {
    niche,
    label: angle?.label ?? niche.label,
    search: [...(angle?.search ?? []), ...niche.search],
    words: new Set([...niche.strong, ...niche.weak, ...(angle?.when ?? [])]),
  };
}

/** With no niche on the list, the subject they keep coming back to is the label. */
function fallbackLabel(corpus: Corpus, topics: readonly VocabularyTerm[]): string {
  if (corpus.docs.length < 2 || corpus.words < ENOUGH_WORDS * 2) return "";
  const subject = topics.find((term) => {
    // A label is a thing. "Fast-paced" and "running" aren't until the list says so.
    if (HOLLOW_WORDS.has(term.word) || /-|(?:ed|ing|ly)$/.test(term.word)) return false;
    const docs = corpus.docs.filter((doc) => doc.words.some((word) => word.key.startsWith(term.word.toLowerCase().slice(0, -1)))).length;
    return term.count >= 4 && docs >= Math.max(2, Math.ceil(corpus.docs.length * 0.6));
  });
  return subject?.word ?? "";
}

export function describeNiche(
  corpus: Corpus,
  match: NicheMatch,
  vocabulary: readonly VocabularyTerm[],
  audience: Audience | null,
  overrides: VoiceOverrides,
): VoiceNiche {
  const topics = vocabulary.filter((term) => term.kind === "topic");
  const chosen = overrides.niche?.trim();
  const label = chosen || match.label || fallbackLabel(corpus, topics);
  const own = topics.map((term) => term.word);

  // Search phrases that share a word with what they said come first.
  const spoken = new Set(own.flatMap((word) => [word.toLowerCase(), `${word.toLowerCase()}s`]));
  const related = (phrase: string) => phrase.toLowerCase().split(" ").some((word) => spoken.has(word));
  const search = [...match.search].sort((a, b) => Number(related(b)) - Number(related(a)));
  // Their own words fill the gaps the list left. "Photographed" adds nothing to "photography".
  const covered = [label, ...search].join(" ").toLowerCase();
  const telling = own.filter((word) => match.niche?.strong.has(word.toLowerCase()) && !/(?:ed|ing)$/.test(word) && !covered.includes(stem(word.toLowerCase())));
  const keywords = label ? [label, ...search.slice(0, 5), ...telling.slice(0, 4)] : [];

  const chosenAudience = overrides.audience?.trim();
  return {
    label,
    keywords: unique(keywords).slice(0, MAX_KEYWORDS),
    audience: chosenAudience || audience?.text || null,
    audienceEvidence: chosenAudience ? null : (audience?.quote ?? null),
  };
}

function unique(items: readonly string[]): string[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
