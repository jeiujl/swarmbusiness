import { SAFER_TO_BUY, SAID_PLAINLY, TOPICS } from "../../lexicons/bio";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { readShape } from "../../brief/shape";
import { restoreCase } from "../../brief/words";
import { readSpeaker } from "../../brief/speaker";
import { baseOf, verbForm } from "../../brief/verbs";
import { capitalize, countChars, countWords, decapitalize, sentences, unstop } from "../../text";
import type { BioInput, VoiceFact, VoiceProfile } from "../../types";
import { belongTogether, mainLane, ownTopics, strays } from "./lanes";
import { findPhrases, isInside, tokenize } from "./phrases";
import { calmDown } from "./pieces";
import { readBio } from "./read";
import type { BioRead, TopicFound } from "./reading";
import { gerund, TOPIC_INDEX } from "./subject";

/**
 * Everything true we know about the creator from their voice profile and their
 * bio, cut to pieces that fit in a line. A rewrite uses what's in here and
 * nothing else.
 */
export interface Material {
  /** "AI tools", "dentist", "insomnia help". Null when nobody has said. */
  subject: string | null;
  /** A job does things. A topic is a thing. */
  isJob: boolean;
  lane: string | null;
  count: Count | null;
  /** "14 years of practice" */
  credential: string | null;
  /** "A curry for 4 pounds that feeds 5", "No split tomato since June" */
  results: string[];
  /** "3 kids" */
  home: string | null;
  audience: Audience | null;
  /** "women", "brands": a group from the bio that still needs narrowing. */
  crowd: string | null;
  /** Lines of theirs that can stand on a profile: "If it needs two pans, I'm not making it." */
  own: string[];
  /** "Fact or hype?" */
  verdict: string | null;
  /** "Be patient with yourself" */
  signOff: string | null;
}

/** "41 AI tools tested this year", in parts. */
export interface Count {
  whole: string;
  number: string;
  things: string;
  /** "test" */
  does: string;
  /** "this year", or "" when nobody said. */
  when: string;
  /** Testing, trying, reviewing: they do it so other people know before they buy. */
  isJudge: boolean;
}

export interface Audience {
  /** "people who run a small business" */
  who: string;
  /** "you run a small business" */
  are: string | null;
  /** "your small business" */
  yours: string | null;
}

/* ---------------------------- Proof -------------------------------------- */

const COUNT = /^((?:about |over |nearly |around |more than )?[\d,.]+[km+]?) (.+?) (\p{L}{3,})(?: (this \w+|last \w+|so far|since .+|in \d{4}))?$/iu;
const JUDGES = new Set("test try review compare audit".split(" "));
/** "I help clients" could be anyone, however many there were. */
const NOTHING_SAID = /^(?:help|see|serve|do|make|get|have|reach|work|complete|finish|sell|gain|earn|win|lose)$/;

function readCount(text: string): Count | null {
  const [, number, things, done, when = ""] = COUNT.exec(unstop(text)) ?? [];
  const does = done && /(?:ed|en|ght|wn|lt|ld|un|ut|ad|ot|ng|nt)$/.test(done) ? baseOf(done) : null;
  if (!number || !things || !does || NOTHING_SAID.test(does)) return null;
  return { whole: unstop(text), number, things, does, when, isJudge: JUDGES.has(does) };
}

/** "Before you pay for them": the reason to watch someone test things you might buy. */
export function beforeTheySpend({ things, isJudge }: Count): { verb: string; rest: string } | null {
  const found = isJudge ? SAFER_TO_BUY.find(([pattern]) => pattern.test(things)) : undefined;
  return found ? { verb: found[1], rest: found[2] } : null;
}

const isTally = (fact: VoiceFact) => fact.kind === "count" && readCount(fact.text) !== null;
const isHome = (text: string) => /\b(?:kids|children|boys|girls|sons|daughters|(?:mum|mom|dad|mother|father|parent) of (?:\d+|\w+))$/i.test(text) && countWords(text) <= 4;
const WENT_WRONG = /\b(?:burnt|burned|ruined|failed|failures?|wrong|broken?|died|dead|crashed|cancelled|lost|wasted|invented|more prompts|mistakes?)\b/i;

/** A result has to be about their own work. Someone who tests things finds results about the things. */
const isResult = (fact: VoiceFact, isJudge: boolean) =>
  !isJudge && !WENT_WRONG.test(fact.text) && !isTally(fact) && !isHome(fact.text) && countWords(fact.text) >= 3 && countChars(fact.text) <= 60 && (fact.kind === "result" || (fact.kind === "count" && countWords(fact.text) <= 6));

/* ---------------------------- Who it's for ------------------------------- */

function readAudience(voice: VoiceProfile, callout: string | null): Audience | null {
  const who = voice.niche.audience?.trim().replace(/^for /i, "") ?? "";
  // "People buying" doesn't say what. It takes at least a word more to recognise yourself.
  if (!who || countWords(who) > 9 || /^people \p{L}+ing$/iu.test(who)) return null;
  const are = callout?.replace(/^if /i, "") ?? null;
  const owned = /^you (?:run|own) (?:a|an) (.+)$/i.exec(are ?? "")?.[1];
  return { who: decapitalize(unstop(who)), are, yours: owned ? `your ${owned}` : null };
}

/* ---------------------------- What they do ------------------------------- */

const stem = (word: string) => word.replace(/'?s$/, "").replace(/([\p{L}]{4})ing$/u, "$1");

/** The words that carry a line, cut back so "feeding" and "feeds" count as one. */
export const keyWords = (text: string) =>
  new Set(tokenize(text).filter(({ low }) => !FUNCTION_WORDS.has(low) && low.length > 2).map(({ low }) => stem(low)));

export function sharesWords(a: string, b: string): boolean {
  const theirs = keyWords(b);
  return [...keyWords(a)].some((word) => theirs.has(word));
}

const plainWords = (text: string) => new Set(tokenize(text).filter(({ low }) => !FUNCTION_WORDS.has(low) && low.length > 2).map(({ low }) => low));

/** The same word in the same form. Looser than `sharesWords`. */
export function sharesExactly(a: string, b: string): boolean {
  const theirs = plainWords(b);
  return [...plainWords(a)].some((word) => theirs.has(word));
}

/** A search phrase that could be the start of "… for beginners". */
const canLead = (phrase: string) =>
  countWords(phrase) >= 2 && countWords(phrase) <= 4 && !/\b(?:for|how|why|what|to|up|will)\b/i.test(phrase) && (!/^\p{L}+ing\b/iu.test(phrase) || /\b(?:tips|help|advice|ideas|recipes|plans?)$/i.test(phrase));

/** "Getting out of debt" is something people do, so it needs a word in front to be something on offer. */
const asOffer = (label: string) => SAID_PLAINLY[label.toLowerCase()] ?? (/^(?:getting|going|losing|waking|paying|saving|learning|starting|growing up)\b/i.test(label) ? `help with ${label}` : label);

function subjectOf({ niche, facts }: VoiceProfile, who: string): { text: string; isJob: boolean } | null {
  const job = facts.find((fact) => fact.kind === "credential" && isJobTitle(fact.text));
  if (job) return { text: decapitalize(unstop(job.text)), isJob: true };
  if (!niche.label) return null;
  const plain = asOffer(niche.label);
  // "Family cooking for people feeding a family" says it twice.
  const fresh = sharesWords(plain, who) ? niche.keywords.find((phrase) => canLead(phrase) && !sharesWords(phrase, who)) : undefined;
  return { text: fresh ?? plain, isJob: false };
}

const asBio = (bio: string): BioInput => ({ displayName: "", handle: "", bio, link: "" });
const isJobTitle = (text: string) => countWords(text) <= 4 && !/\d/.test(text) && readBio(asBio(text)).roles.length > 0;

/* ---------------------------- Lines of their own ------------------------- */

const MOST_OWN_CHARS = 64;
const PAST = /\b(?:was|were|did|had|went|got|took|gave|made|came|said|told|\p{L}{3,}ed)\b/iu;
/** "Them" needs a line before it to say who. "Her own dinner" doesn't, once the bride is in the sentence. */
const LOOSE = /\b(?:it|them|him|they|he|she|this|that|these|those|one|which|there|then)\b|\b(?:his|her|their)\b(?! own\b)/i;

/** The few kinds of sentence that make sense on a profile with nothing around them. */
const STANDS_ALONE: readonly RegExp[] = [
  /^if it \p{L}+ .+, i(?:'m| am| do| don't| won't)\b/iu,
  /^my (?!name\b)\p{L}+ (?:would|is|are|has|thinks|calls|likes|hates|wants|loves|still|can't|won't|says)\b/iu,
  /^i(?:'ve| have) never \p{L}+ .{8,}/iu,
  /^i(?: still| always| never| only| don't| can't| won't| refuse to) \p{L}+ .{6,}/iu,
  /^(?:one|two|three|four|five|six|\d+) (?:kids|children|dogs|cats|toddlers|teenagers|jobs) and .{8,}/iu,
];

function ownLines(voice: VoiceProfile): string[] {
  const quotes = [...voice.facts.map((fact) => fact.quote), ...voice.humor.examples, ...voice.habits.map((habit) => habit.example)];
  const lines = quotes
    .flatMap((quote) => sentences(quote).flatMap(({ text }) => [text, ...text.split(/,? (?:so|and|but) (?=(?:if|my|i|no|never)\b)/i)]))
    .map((line) => capitalize(unstop(line).replace(/^(?:so|and|but|like|well|now),? /i, "").replace(/^i(?:'ve| have) got (?=(?:one|two|three|four|five|six|\d+) \p{L}+ and\b)/iu, "").replace(/!+$/, "")))
    .filter((line) => countChars(line) <= MOST_OWN_CHARS && countWords(line) >= 5 && !PAST.test(line) && !/["\u201C?]/.test(line))
    .filter((line) => STANDS_ALONE.some((shape) => shape.test(line)) && (/^if it\b/i.test(line) || !LOOSE.test(line)) && readShape(line).shape !== "order");
  return [...new Set(lines)].slice(0, 4);
}

/* ---------------------------- All of it ---------------------------------- */

function laneOfVoice(voice: VoiceProfile): string | null {
  const known = [voice.niche.label, ...voice.niche.keywords].join(", ");
  return findPhrases(known, tokenize(known), TOPIC_INDEX)[0]?.group ?? null;
}

/** The subject the bio itself names. A liking doesn't count, and neither does one label out of five. */
function topicOf(read: BioRead): TopicFound | null {
  const main = mainLane(read);
  const topic = ownTopics(read).find((item) => item.kind === "listed" && item.lane === main && !isInside(item, [...read.filler, ...read.asks]));
  return topic?.isLabel && strays(read).length >= 2 ? null : (topic ?? null);
}

/** "Mindset | Money | Manifestation" is two subjects we know, so both go in. */
function subjectIn(read: BioRead): string | null {
  const topic = topicOf(read);
  if (!topic) return null;
  const other = topic.isLabel ? ownTopics(read).find((item) => item !== topic && item.isLabel && item.kind === "listed" && item.lane !== topic.lane && !isInside(item, read.filler)) : undefined;
  return other ? `${nameOf(read, topic)} and ${decapitalize(nameOf(read, other))}` : nameOf(read, topic);
}

/** As typed, without the hash or the shouting. */
function nameOf(read: BioRead, { text, lane }: TopicFound): string {
  const calm = calmDown(text.replace(/^#/, ""), read);
  // "Making a game": people search for games.
  return countWords(calm) === 1 && TOPICS[lane]?.includes(`${calm.toLowerCase()}s`) ? `${calm}s` : calm;
}

/** The lane the bio's own work puts it in. */
function laneOfWork(read: BioRead): string | null {
  const lane = read.roles.length > 0 || read.work.length > 0 || topicOf(read) ? mainLane(read) : null;
  const isBorrowed = lane !== null && !read.roles.some((role) => role.lane === lane) && !topicOf(read);
  return lane === "own" || isBorrowed ? null : lane;
}

const NOTHING: Material = { subject: null, isJob: false, lane: null, count: null, credential: null, results: [], home: null, audience: null, crowd: null, own: [], verdict: null, signOff: null };

/** What the bio gives when there's no profile, or the profile is about something else. */
function fromBioAlone(read: BioRead): Material {
  // "Helping ambitious women unlock their potential": the potential goes, and the women stay.
  const group = read.audience.find((item) => item.kind === "big" || (item.kind === "named" && isInside(item, read.filler)))?.text.replace(/^(?:helping|help|for|teaching|coaching|supporting|empowering|inspiring) /i, "");
  return {
    ...NOTHING,
    lane: laneOfWork(read),
    subject: subjectIn(read),
    crowd: group && countWords(group) <= 4 ? decapitalize(group) : null,
  };
}

export function gatherMaterial(read: BioRead, voice?: VoiceProfile): Material {
  const lane = laneOfWork(read);
  const spoken = voice ? laneOfVoice(voice) : null;
  // A bio about teeth can't borrow facts about AI tools. One of the two belongs to somebody else.
  if (!voice || (lane && spoken && !belongTogether(lane, spoken))) return fromBioAlone(read);

  const speaker = readSpeaker(voice);
  const { facts } = voice;
  const count = facts.filter(isTally).map((fact) => readCount(fact.text)).find(Boolean) ?? null;
  const audience = readAudience(voice, speaker.callout);
  const subject = subjectOf(voice, audience?.who ?? "");
  return {
    subject: (count && voice.niche.label && !subject?.isJob ? asOffer(voice.niche.label) : subject?.text) ?? fromBioAlone(read).subject,
    isJob: subject?.isJob ?? false,
    lane: lane ?? spoken,
    count,
    credential: facts.find((fact) => fact.kind === "credential" && !isHome(fact.text) && !isJobTitle(fact.text) && countChars(fact.text) <= 60)?.text ?? null,
    results: facts.filter((fact) => isResult(fact, count?.isJudge ?? false)).map((fact) => unstop(fact.text)),
    home: facts.find((fact) => isHome(fact.text))?.text ?? null,
    audience,
    crowd: null,
    own: ownLines(voice),
    verdict: speaker.eitherOr?.text ?? null,
    signOff: speaker.signOff && readShape(speaker.signOff.text).shape === "order" && countWords(speaker.signOff.text) >= 3 ? speaker.signOff.text : null,
  };
}

/* ---------------------------- The name field ------------------------------ */

const AGENTS: Readonly<Record<string, string>> = {
  photograph: "photographer", train: "trainer", teach: "teacher", coach: "coach", bake: "baker", write: "writer",
  design: "designer", paint: "painter", restore: "restorer", film: "filmmaker", tutor: "tutor", groom: "groomer",
};

/** "Over 200 weddings photographed" to "Wedding photographer". */
function jobFrom({ does, things }: Count): string | null {
  const agent = AGENTS[does];
  return agent && /^\p{L}+[^s]s$/iu.test(things) ? `${things.slice(0, -1)} ${agent}` : null;
}

/** "I clean ovens so you don't have to" to "Cleaning ovens", "We rehome retired greyhounds" to "Rehoming retired greyhounds". */
function doingIt(read: BioRead): string | null {
  const work = read.work[0]?.text ?? "";
  if (/^teaching\b/i.test(work) && countWords(work) <= 5) return work;
  const [, verb = "", rest = ""] = /^(?:i|we) (\p{L}+) (.+)$/iu.exec(work) ?? [];
  const [things] = /^(?:\p{L}+ ){0,2}?\p{L}{2,}[^s\W]s(?= |$)/iu.exec(rest) ?? [];
  if (!things || things.split(" ").some((word) => FUNCTION_WORDS.has(word.toLowerCase()))) return null;
  return `${verbForm(verb.toLowerCase(), "ing") ?? gerund(verb.toLowerCase())} ${calmDown(things, read)}`;
}

/** What to put next to the name: the job or the subject, in the words people would search for. */
export function searchName(read: BioRead, { subject, count }: Material): string | null {
  const role = read.roles[0];
  if (role) return capitalize(role.text.toLowerCase().replace(/[\p{L}']+/gu, restoreCase));
  const topic = topicOf(read);
  const fromBio = doingIt(read) ?? (topic && nameOf(read, topic));
  if (fromBio && countWords(fromBio) >= 2) return capitalize(fromBio);
  return capitalize((count && jobFrom(count)) || subject || fromBio || "") || null;
}
