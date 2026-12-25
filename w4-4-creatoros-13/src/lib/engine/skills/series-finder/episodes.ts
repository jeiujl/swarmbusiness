import { asQuestion, isPluralName, readPhrase } from "../../brief";
import { gist } from "../../brief/material";
import { isNumber } from "../../brief/shape";
import { isVerb } from "../../brief/verbs";
import { ADJECTIVES, DETERMINERS } from "../../brief/words";
import { NICHES } from "../../lexicons/niches";
import { COMMON_WORDS, FLAVOR_WORDS, FUNCTION_WORDS, PEOPLE_WORDS } from "../../lexicons/words";
import { capitalize, fold, words } from "../../text";
import type { CompetitorPost, Transcript, VoiceProfile } from "../../types";
import type { SignalKind } from "./signals";
import { subjectsFor, type SubjectKind, type Subjects } from "./subjects";

/** Which subjects are left for this creator, and how each kind of series turns one into an episode title. */

export interface Area {
  /** "family cooking". Empty when nothing settles it. */
  label: string;
  subjects: Subjects;
  /** Built from their own words, because no list covers what they do. */
  isOwnWords: boolean;
}

/** Niches with subjects of their own that the lexicon has no entry for. */
const ALSO: readonly { label: string; words: ReadonlySet<string> }[] = [
  {
    label: "old furniture",
    words: new Set("chair chairs armchair sofa footstool upholstery upholster webbing springs stuffing staple staples velvet hessian varnish veneer dresser".split(" ")),
  },
];

const ENOUGH_WORDS = 3;
/** Plenty to tell what somebody talks about, however much they paste. */
const MAX_CHARS = 20_000;

/** A niche's own words in what they said, telling ones counted twice. */
function nicheFromWords(transcripts: readonly Transcript[]): string {
  const said = ` ${fold(transcripts.map((item) => item.text).join(" ").slice(0, MAX_CHARS))} `;
  const count = (terms: ReadonlySet<string>) => [...terms].filter((term) => said.includes(` ${term} `)).length;
  const listed = NICHES.map(({ label, strong, weak }) => ({ label, score: 2 * count(strong) + count(weak) }));
  const also = ALSO.map(({ label, words: terms }) => ({ label, score: 2 * count(terms) }));
  const best = [...also, ...listed].sort((a, b) => b.score - a.score)[0]!;
  return best.score >= ENOUGH_WORDS ? best.label : "";
}

const MOST_THINGS = 4;

/** Things they name out loud: "the webbing", "a curtain", "old springs". Most mentioned first. */
function thingsNamed(voice: VoiceProfile, transcripts: readonly Transcript[]): string[] {
  const topics = new Set(voice.vocabulary.filter((term) => term.kind === "topic").map((term) => term.word.toLowerCase()));
  const counts = new Map<string, number>();
  for (const { text } of transcripts) {
    const all = words(text.slice(0, MAX_CHARS)).map((word) => word.toLowerCase());
    all.forEach((word, at) => {
      const before = all[at - 1] ?? "";
      const isNamed = DETERMINERS.has(before) || ADJECTIVES.has(before);
      if (isNamed && isThing(word) && endsName(all[at + 1] ?? "")) counts.set(word, (counts.get(word) ?? 0) + (topics.has(word) ? 2 : 1));
    });
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, MOST_THINGS).map(([word]) => word);
}

const PLAIN_LISTS = [COMMON_WORDS, FUNCTION_WORDS, ADJECTIVES, FLAVOR_WORDS, PEOPLE_WORDS];

function isThing(word: string): boolean {
  return word.length > 3 && !/['\u2019]/.test(word) && !isNumber(word) && !isVerb(word, "ing") && !PLAIN_LISTS.some((list) => list.has(word));
}

/** "the seat pad" is about the pad. A name is over when a small word or a verb comes next, but "the dear one" names nothing. */
function endsName(next: string): boolean {
  if (/^ones?$/.test(next)) return false;
  return !next || FUNCTION_WORDS.has(next) || COMMON_WORDS.has(next) || isVerb(next, "s") || isVerb(next, "past");
}

type Way = (thing: string, plural: boolean) => string;

const WAYS: Record<SubjectKind, readonly Way[]> = {
  claims: [
    (thing) => `What people get wrong about the ${thing}`,
    (thing, plural) => `Whether the ${thing} ${plural ? "matter" : "matters"} as much as people say`,
    (thing) => `What everyone says about the ${thing}`,
  ],
  jobs: [
    (thing) => `The ${thing}, up close`,
    (thing) => `The ${thing}, start to finish`,
    (thing) => `What to look at first on the ${thing}`,
    (thing) => `The ${thing}, for a complete beginner`,
  ],
  snags: [
    (thing, plural) => `the ${thing} ${plural ? "let" : "lets"} you down`,
    (thing, plural) => `the ${thing} ${plural ? "take longer than they" : "takes longer than it"} should`,
    (thing, plural) => `the ${thing} ${plural ? "go" : "goes"} wrong`,
  ],
};

/** With no list to draw on, the subjects are the few things they mention most, each looked at in a few ways. */
function subjectsFromWords(voice: VoiceProfile, transcripts: readonly Transcript[]): Subjects {
  const things = thingsNamed(voice, transcripts);
  const inTurn = (ways: readonly Way[]) =>
    ways.flatMap((_, round) => things.map((thing, at) => ways[(at + round) % ways.length]!(thing, isPluralName(thing))));
  return { claims: inTurn(WAYS.claims), jobs: inTurn(WAYS.jobs), snags: inTurn(WAYS.snags) };
}

export function areaFor(voice: VoiceProfile, transcripts: readonly Transcript[]): Area {
  const own = voice.niche.label;
  const label = subjectsFor(own) ? own : nicheFromWords(transcripts);
  const listed = subjectsFor(label);
  return { label: own || label, subjects: listed ?? subjectsFromWords(voice, transcripts), isOwnWords: listed === null };
}

/* ---------------------------- What's left to make ---------------------- */

/** The words that make a subject that subject: "contracts" in "The app that reads contracts for you". */
function telling(text: string): string[] {
  const generic = /^(?:app|tool|thing|day|week|minute|hour|people|good|new|first|last|same|start|finish|nothing|goes?)$/;
  return [...gist(text)].filter((word) => word.length > 2 && !COMMON_WORDS.has(word) && !generic.test(word));
}

function isCovered(subject: string, said: ReadonlySet<string>): boolean {
  const own = telling(subject);
  const all = own.length > 0 ? own : [...gist(subject)];
  return all.length > 0 && all.filter((word) => said.has(word)).length >= all.length * 0.6;
}

/** Words that turn up in two or more of the posts everyone else is making. */
function crowdedWords(posts: readonly CompetitorPost[]): Set<string> {
  const counts = new Map<string, number>();
  for (const post of posts) for (const word of telling(post.text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return new Set([...counts].filter(([, count]) => count >= 2).map(([word]) => word));
}

const ENOUGH = 8;

/** Leaves out what they've already filmed, then what the neighbours have worn out, as long as there's enough left. */
export function openSubjects({ subjects, isOwnWords }: Area, transcripts: readonly Transcript[], posts: readonly CompetitorPost[]): Subjects {
  if (isOwnWords) return subjects;
  const said = gist(transcripts.map((item) => `${item.title} ${item.text}`).join(" "));
  const crowded = crowdedWords(posts);
  const left = (kind: SubjectKind): string[] => {
    const fresh = subjects[kind].filter((subject) => !isCovered(subject, said));
    const quiet = fresh.filter((subject) => !telling(subject).some((word) => crowded.has(word)));
    return quiet.length >= ENOUGH ? quiet : fresh;
  };
  return { claims: left("claims"), jobs: left("jobs"), snags: left("snags") };
}

/* ---------------------------- Titles ----------------------------------- */

const isSentence = (subject: string) => readPhrase(subject, { expect: "statement" }).shape === "statement";

/** "You can't freeze cooked rice", in quotes because somebody else says it. */
const asQuoted = (subject: string) => (isSentence(subject) ? `"${subject}"` : subject);

const asWhy = (subject: string) => asQuestion(readPhrase(`why ${subject}`)) ?? `When ${subject}`;

const TITLES: Partial<Record<SignalKind, (subject: string) => string>> = {
  verdict: asQuoted,
  belief: asQuoted,
  tally: asQuoted,
  "plain-belief": asQuoted,
  asked: asWhy,
  "plain-ask": asWhy,
  mistake: (subject) => `When ${subject}`,
  "plain-snag": (subject) => `When ${subject}`,
};

export function episodeTitle(kind: SignalKind, subject: string): string {
  return (TITLES[kind] ?? capitalize)(subject);
}
