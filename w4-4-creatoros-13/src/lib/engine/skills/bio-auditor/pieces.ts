import { restoreCase } from "../../brief/words";
import { FUNCTION_WORDS } from "../../lexicons/words";
import { capitalize, countChars, countWords, decapitalize, stop } from "../../text";
import type { Span } from "../../types";
import { mainLane, ownTopics, strays } from "./lanes";
import { isInside, overlaps } from "./phrases";
import { spanOf, type BioRead, type Found } from "./reading";

/** What a line does for a visitor. "own" is flavour: "Same.", "Slow replies." "detail" is where and when. */
export type Job = "what" | "who" | "proof" | "gain" | "own" | "detail";

/** One finished line a bio can be built from. */
export interface Piece {
  /** With its stop: "41 so far this year." */
  text: string;
  jobs: readonly Job[];
  /** Roughly the points it earns, so only promising combinations get scored. */
  worth: number;
  from: "bio" | "voice" | "gap";
  /** "41 so far this year" needs "I test AI tools" in front of it. */
  needsThings?: boolean;
  /** Which line of the current bio it came from, when there's more than one. */
  row?: number;
  /** A job or a subject that "for beginners" can follow. "Plant mum" isn't one. */
  takesWho?: boolean;
}

const LONGEST = 92;

/** Places where a long sentence can stop and still be one. */
const BREAKS = /,? (?=(?:that|which|who|they|so that|without|because|one \p{L}+ at a time)\b)|, | (?=(?:and|or|so) )/giu;

/** The longest whole-sounding start of a sentence that fits. */
function shorten(text: string): string {
  if (countChars(text) <= LONGEST) return text;
  const cuts = Array.from(text.matchAll(BREAKS), (match) => text.slice(0, match.index)).filter((part) => countChars(part) <= LONGEST && countWords(part) >= 3);
  return cuts.at(-1) ?? "";
}

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

const isShouting = ({ plain }: BioRead) => count(plain, /\p{L}/gu) >= 8 && count(plain, /\p{Lu}/gu) > count(plain, /\p{L}/gu) * 0.6;

/** Every line starts small, which is a choice worth keeping. "Kettle" can still have its capital. */
export function startsSmall({ segments, hashtags, tokens, plain }: BioRead): boolean {
  const lines = segments.filter((segment) => !isInside(segment, hashtags) && /^["'(]?\p{L}/u.test(segment.text));
  // One small letter halfway down a bio that opens on a number could be a slip. A small "i" never is.
  const isEnough = lines.length >= 2 || (lines.length === 1 && (lines[0] === segments[0] || /(?:^| )i /.test(plain)));
  return tokens.length >= 3 && isEnough && lines.every((line) => /^["'(]?\p{Ll}/u.test(line.text));
}

/** "SCREEN PRINTED IN GLASGOW" to "screen printed in Glasgow". */
export function calmDown(text: string, read: BioRead): string {
  if (!isShouting(read)) return text;
  const places = new Set(read.places.flatMap((place) => place.text.toLowerCase().split(/[^\p{L}']+/u)));
  return text.toLowerCase().replace(/[\p{L}']+/gu, (word) => (places.has(word) ? capitalize(word) : restoreCase(word)));
}

/** Their words with the spaces, shouting and stray signs taken out. */
export function tidy(text: string, read: BioRead): string {
  const calm = calmDown(text, read);
  const plain = calm.replace(/\s+/g, " ").replace(/^[^\p{L}\p{N}"'\u2018\u201C(+#\u00A3$\u20AC]+/u, "").replace(/!+$/, "").trim();
  return startsSmall(read) ? plain : capitalize(plain);
}

/** A kiss at the end isn't followed by a full stop. */
const close = (text: string) => (/ x+$/i.test(text) ? text : stop(text));

/* ---------------------------- What stays ----------------------------------- */

/** The segment without the parts an editor would strike. */
function unstruck(read: BioRead, segment: Found, struck: readonly Span[]): string {
  const parts = Array.from(segment.text.matchAll(/[^,]+/g), (match) => spanOf(read.text, { start: segment.start + match.index, end: segment.start + match.index + match[0].length }));
  const kept = parts.filter((part) => !isInside(part, struck));
  if (kept.length > 0) return kept.map((part) => part.text.trim()).join(", ");
  // "Full-service creative agency": the words in front go, the noun stays.
  const last = struck.filter((item) => overlaps(item, segment)).at(-1)!;
  const rest = read.text.slice(last.end, segment.end);
  if (/^ \p{L}/u.test(rest) && !FUNCTION_WORDS.has(rest.trim().split(" ")[0]!.toLowerCase()) && isInside({ start: last.end + 1, end: segment.end }, [...read.roles, ...read.topics]) && countWords(segment.text.slice(0, last.end - segment.start)) <= 5) return rest.trim();
  // "Personal trainer helping you be your best self": the front half is still good.
  const first = Math.min(...struck.filter((item) => overlaps(item, segment)).map((item) => item.start));
  const front = segment.text.slice(0, Math.max(0, first - segment.start)).replace(/(?:\s(?:and|or|but|for|with|to|the|a|who|that|is|helping|&))+\s*$/i, "").trim();
  return /^(?:i|we|i'm|we're|the|my|our|a|an)$/i.test(front) ? "" : front;
}

const POINTS: Readonly<Record<Job, number>> = { what: 14, who: 9, proof: 12, gain: 6, detail: 8, own: 1 };
const WHEN = /\d|\b(?:(?:mon|tues?|wed(?:nes)?|thurs?|fri|sat(?:ur)?|sun)(?:days?)?|weekdays?|weekends?|january|february|march|april|june|july|august|september|october|november|december|online)\b/i;

function jobsOf(read: BioRead, span: Span): Job[] {
  const lane = mainLane(read);
  const has = (items: readonly Span[]) => items.some((item) => overlaps(item, span));
  const jobs: Job[] = [];
  if (has(read.roles) || has(read.work) || has(ownTopics(read).filter((topic) => topic.kind === "listed" && topic.lane === lane))) jobs.push("what");
  if (has(read.audience.filter((item) => item.kind === "named"))) jobs.push("who");
  if (has(read.numbers.filter((item) => item.kind === "done" || item.kind === "made")) || has(read.proofs.filter((item) => item.kind === "credential" || item.kind === "streak"))) jobs.push("proof");
  if (has(read.gains.filter((item) => item.kind !== "vague"))) jobs.push("gain");
  // "Kiln opens Thursdays" is a time, even if a kiln is what it's about.
  const isOnlyTime = jobs.length === 1 && jobs[0] === "what" && !has(read.roles) && !has(read.work) && /\b(?:re)?opens?\b/i.test(read.text.slice(span.start, span.end));
  if (jobs.length > 0 && !isOnlyTime) return jobs;
  return [has(read.places) || WHEN.test(read.text.slice(span.start, span.end)) ? "detail" : "own"];
}

/** Says nothing by itself: an age, "hi", "Helping you", "Lifestyle", "Lose weight fast". */
function isScrap(read: BioRead, span: Span, text: string): boolean {
  if (/^(?:helping|help|for|inspiring|empowering|teaching) (?:you|others|people|everyone)$/i.test(text)) return true;
  const isAll = (item: Span) => item.start <= span.start + 1 && item.end >= span.end - 1;
  if (read.gains.some((gain) => gain.kind === "vague" && isAll(gain)) || read.audience.some((item) => (item.kind === "you" || item.kind === "wide") && isAll(item))) return true;
  // "Turning $100 into $10k" is a promise about somebody's money, and nobody has said whose.
  if (/\b(?:turn|turning|make|making|earn|earning|into)\b/i.test(text) && read.numbers.some((item) => item.kind === "loose" && /^[\u00A3$\u20AC]/.test(item.text) && overlaps(item, span))) return true;
  if (read.topics.some((topic) => topic.kind === "broad" && overlaps(topic, span)) && countWords(text) <= 2) return true;
  const isNamed = isInside(span, [...read.places, ...read.contacts]) || read.topics.some((topic) => isAll(topic) && (topic.kind === "listed" || /^\p{Lu}/u.test(topic.text)));
  return countWords(text) === 1 && !isNamed && !/^[\u00A3$\u20AC]?\d+\D|^[\u00A3$\u20AC]/.test(text);
}

interface Part extends Piece {
  span: Span;
  /** A lone word between bars: "Strategy | Design". */
  isLabel: boolean;
  /** Starts with a word on none of our lists, so it could be a town. */
  isUnknown: boolean;
}

/** Joins what only works side by side: "Comedian. Tall.", "Med student in London", "Strategy and design". */
function join(before: Part, next: Part, read: BioRead): Part | null {
  // "312 so far" is about the line in front of it.
  if (/^\S+ (?:so far|and counting|to date)\.?$/i.test(next.text)) return { ...before, text: `${before.text} ${next.text}`, jobs: [...new Set([...before.jobs, ...next.jobs])], worth: before.worth + next.worth };
  const between = read.text.slice(before.span.end, next.span.start);
  const isPlace = read.places.some((place) => place.start === next.span.start && place.end >= next.span.end - 1) && !/\d/.test(next.text);
  const text = before.text.replace(/\.$/, "");
  if (isPlace && before.jobs.includes("what") && countWords(text) <= 4 && !/\b(?:in|from)\b/i.test(text)) return { ...before, text: `${text} in ${next.text}` };
  if (before.isLabel && next.isLabel && /[|\u2022\u00B7/+]/.test(between)) return { ...before, text: stop(`${text.replace(/ and (?=\S+$)/, ", ")} and ${decapitalize(next.text)}`), jobs: [...new Set([...before.jobs, ...next.jobs])] };
  return next.jobs.length === 1 && next.jobs[0] === "own" && !next.isLabel && countWords(next.text) <= 2 ? { ...before, text: `${before.text} ${next.text}` } : null;
}

function partOf(read: BioRead, segment: Found, struck: readonly Span[], used: Span | null): Part | null {
  const ask = read.asks.find((item) => overlaps(item, segment) && (item === used || item.way !== "pointer" || item.promise === ""));
  const span = ask ? spanOf(read.text, { start: segment.start, end: Math.max(segment.start, ask.start) }) : segment;
  const text = shorten(tidy(isInside(span, struck) ? unstruck(read, span, struck) : span.text, read));
  const jobs = jobsOf(read, span);
  // "Ex-Spotify" is one word and worth six points, so proof and people are never scraps.
  const isSolid = isInside(span, read.roles) || jobs.length > 1 || jobs[0] === "proof" || jobs[0] === "who";
  if (countWords(text) === 0 || (!isSolid && isScrap(read, span, text))) return null;
  return {
    text: close(text),
    jobs,
    worth: jobs.reduce((total, job) => total + POINTS[job], 0),
    from: "bio",
    row: /\n/.test(read.text.trim()) ? count(read.text.slice(0, segment.start), /\n/g) : undefined,
    takesWho: jobs.length === 1 && jobs[0] === "what" && countWords(text) <= 4 && !/\b(?:for|mum|mom|mama|dad|wife|husband|sister|brother)\b/i.test(text),
    span,
    isLabel: countWords(text) <= 2 && read.topics.some((topic) => topic.isLabel && topic.start === segment.start),
    isUnknown: read.topics.some((topic) => topic.kind === "rare" && topic.start === segment.start),
  };
}

/**
 * Everything in the current bio worth keeping, in the creator's own words and
 * order. `used` is the ask that will close the new version, so it isn't said twice.
 */
export function keepers(read: BioRead, used: Span | null): Piece[] {
  const away = strays(read);
  const isWhole = (item: Span) => countWords(partOfText(read, item)) <= countWords(read.text.slice(item.start, item.end)) + 1;
  // "Coffee lover" goes. "Just a mum who codes" is a sentence, and the mum is part of it.
  const spare = away.filter((item) => isWhole(item) && (away.length >= 2 || !isInside(item, read.numbers)));
  const struck = [...read.filler, ...spare, ...read.hashtags];
  const kept: Part[] = [];
  for (const segment of read.segments) {
    const before = kept.at(-1);
    // "Reactive dog? Same." and "Comedian. Tall.": one word that only works behind the line it answers.
    if (before && isAside(read, before, segment, struck)) {
      kept[kept.length - 1] = { ...before, text: `${before.text} ${stop(tidy(segment.text, read))}`, span: { start: before.span.start, end: segment.end } };
      continue;
    }
    const part = partOf(read, segment, struck, used);
    if (!part) continue;
    const joined = before ? join(before, part, read) : null;
    if (joined) kept[kept.length - 1] = joined;
    else kept.push(part);
  }
  // A single label says no more than the subject does, and a pile of them says less.
  const full = kept.filter((part) => !part.isLabel || (countWords(part.text) >= 2 ? away.length < 2 : part.isUnknown && kept.length > 1));
  return (full.length > 0 ? full : homeLife(read)).map(({ text, jobs, worth, from, row, takesWho }) => ({ text, jobs, worth, from, row, takesWho }));
}

/** The comma-separated part of a line that a word stands in. */
function partOfText(read: BioRead, { start, end }: Span): string {
  const segment = read.segments.find((item) => overlaps(item, { start, end }));
  if (!segment) return "";
  const front = read.text.slice(segment.start, start).split(",").at(-1)!;
  return front + read.text.slice(start, end) + read.text.slice(end, segment.end).split(",")[0]!;
}

const isAside = (read: BioRead, before: Part, segment: Found, struck: readonly Span[]) =>
  countWords(segment.text) === 1 && !isInside(segment, read.places) && /^\p{L}+[.!]?$/u.test(segment.text) && /^[.!?]?\s*$/.test(read.text.slice(before.span.end, segment.start)) && !isInside(segment, [...struck, ...read.asks]);

/** "Mum of 3" isn't what the account is about, but when it's all there is it's a start. */
function homeLife(read: BioRead): Piece[] {
  const life = read.numbers.find((item) => item.kind === "life" && isInside(item, read.personal));
  return life ? [{ text: stop(tidy(life.text, read)), jobs: ["own"], worth: POINTS.own, from: "bio", row: 0 }] : [];
}
