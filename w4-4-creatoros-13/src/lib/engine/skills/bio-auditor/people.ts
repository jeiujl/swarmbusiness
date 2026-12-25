import { BIG_GROUPS, EVERYONE, NOT_PEOPLE, OFFERS, PEOPLE, VAGUE_GAINS, WORK_VERBS } from "../../lexicons/bio";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { countWords } from "../../text";
import type { Span } from "../../types";
import { findPhrases, indexPhrases, isInside, overlaps, tokenize, withoutOverlaps, type Token } from "./phrases";
import {
  endOfClause,
  matches,
  segmentAt,
  spanOf,
  trimmedSpan,
  type AudienceFound,
  type Found,
  type GainFound,
  type NumberFound,
  type RoleFound,
  type TopicFound,
} from "./reading";
import { isContentWord, isNumber, isStock, qualifierStart, TOPIC_INDEX } from "./subject";

const PEOPLE_INDEX = indexPhrases({ people: PEOPLE, everyone: EVERYONE });
const OFFER_INDEX = indexPhrases({ offer: OFFERS });
const VAGUE_INDEX = indexPhrases({ vague: VAGUE_GAINS });
const NOT_PEOPLE_WORDS = new Set(NOT_PEOPLE);
const BIG_GROUP_WORDS = new Set(BIG_GROUPS);

/* ---------------------------- Who it's for -------------------------------- */

/** "climbers", "florists", "Italians". Plurals only: a singular is usually the creator's own job. */
function looksLikePeople(low: string): boolean {
  return /(?:ers|ors|ists|ians|women|men|ees|holders|folk)$/.test(low) && low.length > 5 && !NOT_PEOPLE_WORDS.has(low);
}

/** Words that may stand in front of a group: "for my busy parents". */
const BEFORE_GROUP = /^(?:the|my|our|your|their|all|any|very|other|more|a|an|and|first|too)$/;
/** Words that carry a group on: "parents of toddlers", "people who hate spreadsheets", "women training for a marathon". */
const AFTER_GROUP = /^(?:who|with|in|over|under|on|that|of|from|and|&|or|\p{L}{3,}ing)$/u;

/** "Before your small business pays for them" is talking to people who have one. */
const YOUR_BUSINESS =
  /\b(?:your|for) (?:(?:small|family|local|new|online|creative|first) (?:business|shop|firm|company|charity)|(?:salon|restaurant|caf\u00E9|cafe|clinic|classroom|allotment|studio|agency|bakery|pub|farm))\b/giu;

interface Group extends Span {
  kind: "named" | "big" | "wide";
  /** Position of its last word among the tokens. */
  last: number;
}

function readGroup(plain: string, tokens: readonly Token[], from: number): Group | null {
  for (let at = from; at < Math.min(tokens.length, from + 6); at++) {
    const token = tokens[at]!;
    if (at > from && !/^[ ,&'-]{1,3}$/.test(plain.slice(tokens[at - 1]!.end, token.start))) return null;
    const listed = findPhrases(plain, tokens.slice(at, at + 4), PEOPLE_INDEX).find((item) => item.first === 0);
    if (!listed && !looksLikePeople(token.low)) {
      if (FUNCTION_WORDS.has(token.low) && !BEFORE_GROUP.test(token.low)) return null;
      continue;
    }
    const noun = at + (listed?.last ?? 0);
    const next = tokens[noun + 1];
    const goesOn = next && AFTER_GROUP.test(next.low) && plain.slice(tokens[noun]!.end, next.start) === " ";
    const last = goesOn ? endOfClause(plain, tokens, noun + 1, 9) : noun;
    const isAlone = last <= noun + 1 && !tokens.slice(from, at).some((word) => !BEFORE_GROUP.test(word.low));
    const kind = !isAlone ? "named" : listed?.group === "everyone" ? "wide" : BIG_GROUP_WORDS.has(token.low) ? "big" : "named";
    return { start: tokens[from]!.start, end: tokens[last]!.end, kind, last };
  }
  return null;
}

const HELPING =
  /^(?:help|helps|helping|teach|teaches|teaching|coach|coaching|support|supporting|show|showing|train|training|guide|guiding|empower|empowering|inspire|inspiring|get|getting)$/;

/** Jobs that say who they're for without a "for": you only book a wedding photographer for one reason. */
const TELLING_ROLE = /^(?:family|children's|kids'?|women's|men's|paediatric|pediatric|bridal|wedding|student|pet|baby|newborn|first-time)\b/i;

export interface People {
  audience: AudienceFound[];
  /** What follows "helping parents": the start of a promise. */
  promises: Found[];
}

export function findPeople(text: string, plain: string, tokens: readonly Token[], segments: readonly Found[], roles: readonly RoleFound[]): People {
  const audience: AudienceFound[] = [];
  const promises: Found[] = [];
  const add = (kind: AudienceFound["kind"], start: number, end: number) => audience.push({ ...trimmedSpan(text, start, end), kind });

  tokens.forEach((token, at) => {
    const next = tokens[at + 1];
    if (!next || plain.slice(token.end, next.start) !== " ") return;
    const isYou = /^your?$/.test(next.low);
    if (token.low === "if" && /^you(?:'re)?$/.test(next.low)) {
      const end = endOfClause(plain, tokens, at, 10);
      if (end > at + 2) add("named", token.start, tokens[end]!.end);
      return;
    }
    const isHelping = HELPING.test(token.low);
    // "So small businesses don't have to" names them, and says what they're spared.
    const isSo = token.low === "so" && !isYou;
    if (token.low !== "for" && !isHelping && !isSo) return;
    const group = isYou ? null : readGroup(plain, tokens, at + 1);
    if (isSo && !/^(?:don't|can|get|won't|never|know|do)$/.test(tokens[(group?.last ?? -2) + 1]?.low ?? "")) return;
    const rest = tokens[group ? group.last + 1 : at + 2];
    const segment = segmentAt(segments, token.start);
    const promise = isHelping && (group || isYou) && rest && segment && rest.start < segment.end ? trimmedSpan(text, rest.start, segment.end) : null;
    // "Helping families" is half the country. "Helping families turn dark houses into bright homes" isn't.
    const isNarrowed = group?.kind === "big" && promise !== null && !isStock(plain.slice(token.start, promise.end)) &&
      (countWords(promise.text) >= 4 ? asGain(plain, promise).kind === "clear" : /^teach/.test(token.low) && /^to \p{L}{3,}/u.test(promise.text));
    if (group) add(isNarrowed ? "named" : group.kind, token.start, group.end);
    else if (isYou) add("you", token.start, next.end);
    if (promise) promises.push(promise);
    if (isSo && segment) promises.push(segment);
  });

  for (const segment of segments) {
    const inside = tokens.filter((token) => overlaps(token, segment));
    const isQuestion = /\?["')]*$/.test(segment.text) && inside.some(isContentWord) && !/^(?:questions?|collab|interested|curious)\b/i.test(segment.text);
    // "Reactive dog?" and "Nervous patients welcome" both tell someone "this is you".
    if (isQuestion || (inside.length > 1 && inside.at(-1)?.low === "welcome")) add("named", segment.start, segment.end);
  }
  for (const item of matches(plain, YOUR_BUSINESS)) add("named", item.start, item.end);
  for (const role of roles) if (TELLING_ROLE.test(role.text)) add("hint", role.start, role.end);
  return { audience: withoutOverlaps(audience), promises };
}

/* ---------------------------- What they get ------------------------------- */

const GAIN_OPENERS =
  /(^|[^\p{L}'])(so (?:that )?(?:you|your|they|it)\b|without \p{L}|before your?\b|(?:tell|show|give|save|find|get|teach) you\b|which (?:one|ones|are|is)\b|what(?:'s| is)? (?:works|worth|actually)|(?:in|under) (?:just |under |about |less than )?[\u00A3$\u20AC]?\d+(?: \p{L}+)?|learn (?:to|how)\b|how to\b|(?:that|which) (?:don't|won't|doesn't|actually|last|fit|work)\b|you (?:can|could|will|don't|won't)\b|you'll\b)/giu;

/** "Free phonics games, every Friday". "Free" needs a thing after it. */
const FREE_THING = /^free \p{L}[\p{L}' -]{3,}/iu;
/** "New lesson every Tuesday": something keeps turning up. */
const REGULAR = /\b(?:every (?:day|week|month|morning|evening|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|weekly|daily)\b/i;

/** Verbs that speak to a visitor when a line opens on them: "Keep your weekends". */
const TO_YOU = /^(?:get|keep|stop|start|feel|eat|sleep|save|wear|look|lose|find|move|stay|spend)$/;
const LIST_NOUNS = /\b(?:things|ways|tips|reasons|rules|steps|questions|mistakes|ideas|recipes|exercises|checks|minutes?|ingredients)\b/i;

/** "Before you pay for them": plain words, and anybody can picture it. */
const BEFORE_IT_COSTS = /^(?:.*\b)?before (?:you|your [\p{L} ]{2,24}?) (?:pays?|buys?|spends?|signs?|books?|orders?|subscribes?|hires?|commits?|downloads?|starts?)\b/iu;

/** Sorts a promise into something you could picture and something you couldn't. */
function asGain(plain: string, found: Found): GainFound {
  const body = plain.slice(found.start, found.end).toLowerCase();
  if (/^(?:i|we)\b.*\bso [\p{L} ]{3,30} don't have to\W*$/u.test(body) || BEFORE_IT_COSTS.test(body)) return { ...found, kind: "clear" };
  const tokens = tokenize(body);
  const vague = findPhrases(body, tokens, VAGUE_INDEX);
  const solid = tokens.filter((token) => (isContentWord(token) || isNumber(token)) && !isInside(token, vague));
  const hasTopic = findPhrases(body, tokens, TOPIC_INDEX).length > 0;
  const isClear = !isStock(body) && (hasTopic || solid.length > 0) && solid.length > (vague.length > 0 ? 1 : 0);
  return { ...found, kind: isClear ? "clear" : "vague" };
}

interface GainContext {
  text: string;
  plain: string;
  tokens: readonly Token[];
  segments: readonly Found[];
  filler: readonly Span[];
  topics: readonly TopicFound[];
  numbers: readonly NumberFound[];
  asks: readonly Span[];
  promises: readonly Found[];
}

export function findGains({ text, plain, tokens, segments, filler, topics, numbers, asks, promises }: GainContext): GainFound[] {
  const clauses = Array.from(plain.matchAll(GAIN_OPENERS)).flatMap((match) => {
    const start = match.index + match[1]!.length;
    const segment = segmentAt(segments, start);
    // "So you don't have to" only says something with the chore in front of it.
    const isChore = segment && /^so you don't have to\W*$/i.test(plain.slice(start, segment.end));
    return segment ? [trimmedSpan(text, isChore ? segment.start : start, segment.end)] : [];
  });
  const direct = segments.filter((segment) => {
    const first = tokens.find((token) => overlaps(token, segment))?.low ?? "";
    return FREE_THING.test(segment.text) || TO_YOU.test(first) || (WORK_VERBS.includes(first) && /\b(?:your|better|without|less|again|at home)\b/i.test(segment.text));
  });
  // "Dinner for five on four pounds", "Three things I check in every house".
  const priced = segments.filter((segment) => {
    const hasPromise = numbers.some((item) => (item.kind === "promise" || item.kind === "made") && overlaps(item, segment));
    const hasThing = topics.some((item) => item.kind === "listed" && overlaps(item, segment)) || LIST_NOUNS.test(segment.text);
    return hasPromise && hasThing && !isInside(segment, asks);
  });
  const inSentence = [...clauses, ...direct, ...priced].filter((item) => countWords(item.text) > 1);
  const clear = withoutOverlaps([...promises, ...inSentence]).map((item) => {
    const gain = asGain(plain, item);
    return isInside(item, filler) ? { ...gain, kind: "vague" as const } : gain;
  });
  // "Tests" are something on offer. "I test" and "the next one to test" are somebody at work.
  const isVerb = (at: number) => /^(?:to|i|we|you|and|who|will|can|please)$/.test(tokens[at - 1]?.low ?? "");
  const offers = findPhrases(plain, tokens, OFFER_INDEX)
    .filter((item) => !(isVerb(item.first) && /^(?:test|audit|review|quote|plan|guide|print|tour)$/.test(tokens[item.first]!.low)))
    .map((item): GainFound => ({
      ...spanOf(text, { start: tokens[qualifierStart(plain, tokens, item.first)]!.start, end: item.end }),
      kind: "offer",
    }))
    .filter((item) => !isInside(item, clear));
  const regular = segments
    .filter((segment) => REGULAR.test(segment.text) && !isInside(segment, [...clear, ...offers, ...asks]) && tokens.some((token) => overlaps(token, segment) && isContentWord(token)))
    .map((segment): GainFound => ({ ...segment, kind: "offer" }));
  return [...clear, ...offers, ...regular].sort((a, b) => a.start - b.start);
}
