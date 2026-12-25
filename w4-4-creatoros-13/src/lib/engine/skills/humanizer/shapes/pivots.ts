import { pastTense, thirdPerson } from "../grammar";
import { hasFact, saysNothing } from "../hollow";
import { likeCase } from "../match";
import { type Reading } from "../read";
import { type Tell } from "../tell";
import { END_OF_THOUGHT, JOINER, PRONOUN, before, look, opensSentence, shape, swapAll } from "./shape";

/** "It's not just X, it's Y" and its cousins. */

const pivotLook = look("contrast-pivot", "contrast-pivot", "strong", "It looks like a point, but nobody doubted the first half.");
const JUST = "(?:just|only|merely|simply)";

/** From the joiner to the end of the second half. */
function revealAfter(reading: Reading, joinAt: number): { start: number; end: number } {
  const rest = reading.flat.slice(joinAt + 1);
  const stop = /[.!?\u2026\n]| \u2014| \u2013|;/.exec(rest.slice(2));
  return { start: joinAt, end: stop ? joinAt + 3 + stop.index : reading.flat.length };
}

/** "Doesn't just save time — it…": the first half becomes a plain claim. */
export const doesntJust = shape(
  pivotLook,
  `\\b(doesn't|don't|didn't|does not|do not|did not|won't|will not|can't|cannot) ${JUST} ([a-z]+)\\b(${END_OF_THOUGHT}*?)(?=${JOINER} ?(?:but )?(?:${PRONOUN})(?:'\\w+)?\\b|[.!] (?:${PRONOUN})(?:'\\w+)?\\b)`,
  (match, reading) => {
    const verb = match[2]!.toLowerCase();
    if (!opensWithSubject(reading, match.index)) return null;
    const aux = match[1]!.toLowerCase();
    const plain = /^do(?:es)/.test(aux) ? thirdPerson(verb) : /^did/.test(aux) ? pastTense(verb) : /^wo|^will/.test(aux) ? `will ${verb}` : /^ca/.test(aux) ? `can ${verb}` : verb;
    const end = match.index + match[0].length;
    const verbEnd = end - match[3]!.length;
    return { ...pivotLook, start: match.index, end, edits: [{ start: match.index, end: verbEnd, text: plain }], reveal: revealAfter(reading, end) };
  },
);

/** "Don't just stand there, it's raining" is an order, not a pivot. */
const opensWithSubject = (reading: Reading, at: number) => !opensSentence(reading, at) && !/(?:,|\b(?:and|but|so|please)) $/i.test(before(reading, at));

const BE: Readonly<Record<string, string>> = { "isn't": "is", "is not": "is", "aren't": "are", "are not": "are", "wasn't": "was", "was not": "was", "weren't": "were", "were not": "were", "'s not": "'s", "'re not": "'re", "'m not": "'m" };
const NOT_BE = "(isn't|is not|aren't|are not|wasn't|was not|weren't|were not|'s not|'re not|'m not)";
const THEN_ITS = "(?:it's|it is|they're|they are|this is|that's|that is|these are|we're|we are|it was|you're|you are|i'm|i am|she's|he's)";

/** "It isn't just a planner, it's 40 dinners": the second half is the claim, so it takes the first half's place. */
export const isntJust = shape(
  pivotLook,
  `${NOT_BE} ${JUST}( about)? (${END_OF_THOUGHT}{1,110}?)(?:${JOINER} ?(?:but )?|[.!] )${THEN_ITS}(?: actually| really)?( about)?(?= )`,
  (match, reading) => {
    const start = match.index;
    const end = start + match[0].length;
    const [whole, negative, about, first = ""] = match;
    const firstAt = start + whole.indexOf(first, negative!.length);
    const isEmpty = (at: number, to: number) => saysNothing(reading, { start: at, end: to }, { grand: true });
    // "Not only fast, it's also cheap" makes two claims, and both stay.
    if (/ only /i.test(whole.slice(0, firstAt - start)) && !about && !isEmpty(firstAt, firstAt + first.length) && !isEmpty(end, revealAfter(reading, end).end)) {
      const pronoun = /\S+$/.exec(whole.replace(/ (?:actually|really)$/i, ""))![0];
      const edits = [
        { start, end: firstAt, text: `${BE[negative!.toLowerCase()]} ` },
        { start: firstAt + first.length, end, text: `, and ${pronoun.toLowerCase()}` },
      ];
      return { ...pivotLook, start, end, edits };
    }
    return pivotToSecondHalf(reading, start, end, negative!, Boolean(about && match[4]), about ? undefined : first);
  },
);

/** "Yoga is more than just stretching. It's a way of life." */
export const moreThan = shape(
  pivotLook,
  `\\b(?:is|are|'s|'re|was) (?:so |much |so much )?more than (?:just )?${END_OF_THOUGHT}{1,60}?((?:${JOINER} ?|[.!] )${THEN_ITS})(?= )`,
  (match, reading) => {
    const end = match.index + match[0].length;
    const reveal = revealAfter(reading, end);
    const isTrip = /\bjourney\b/i.test(reading.flat.slice(reveal.start, reveal.end));
    if (isTrip || saysNothing(reading, reveal, { grand: true })) {
      return { ...pivotLook, start: match.index, end, edits: [{ start: end - match[1]!.length, end: reveal.end, text: "" }] };
    }
    if (hasFact(reading, { start: match.index, end })) return null;
    // "It's more than just being tired, it's a state of exhaustion": the second half is the definition.
    return { ...pivotLook, start: match.index, end, edits: [{ start: match.index, end, text: /^\S+/.exec(match[0])![0] }] };
  },
);

/** "It's not about X. It's about Y." */
export const notAbout = shape(
  pivotLook,
  `${NOT_BE} (?:really |actually )?about (${END_OF_THOUGHT}{1,90}?)(?:${JOINER} ?(?:but )?|[.!] )${THEN_ITS}(?: really| actually)? (about)(?= )`,
  (match, reading) => pivotToSecondHalf(reading, match.index, match.index + match[0].length, match[1]!, true),
);

/** "This isn't a planner. It's a movement." Only when the second half is all trumpet. */
export const isntIts = shape(
  pivotLook,
  `\\b[\\w-]+ ?${NOT_BE} (an? |the |your |another )(${END_OF_THOUGHT}{1,50}?)(?:${JOINER} ?|[.!] )${THEN_ITS}(?= (?:an? |the |your ))`,
  (match, reading) => {
    const end = match.index + match[0].length;
    const reveal = revealAfter(reading, end);
    if (!saysNothing(reading, reveal, { grand: true })) return null;
    const verbAt = match.index + match[0].toLowerCase().indexOf(match[1]!.toLowerCase());
    return pivotToSecondHalf(reading, verbAt, end, match[1]!, false);
  },
);

/** "Standing out isn't optional, it's essential" says it matters, twice. */
export const isntOptional = shape(
  pivotLook,
  `(?:\\b(isn't|is not|aren't|are not)|('s not|'re not)) (?:optional|negotiable|an? (?:luxury|option|bonus|extra|nice[- ]to[- ]have)|nice[- ]to[- ]have)(?:${JOINER} ?(?:but )?|[.!] )(?:it's|it is|they're|they are|that's) (?:absolutely |now |simply )?(?:essential|crucial|vital|critical|necessary|important|non-negotiable|mandatory|everything|survival|a (?:necessity|must|need|requirement))\\b`,
  (match) => {
    const isMany = /^(?:are|'re)/i.test(match[1] ?? match[2]!);
    const end = match.index + match[0].length;
    const text = `${match[2] ? " " : ""}${isMany ? "matter" : "matters"}`;
    return { ...pivotLook, start: match.index, end, edits: [{ start: match.index, end, text }], dropsSentence: "when empty" };
  },
);

const DENIES = "(?:(?:'s| is| was) not| isn't| wasn't)";
/** What nobody could check. "It wasn't the pan. It wasn't the heat. It was the butter" is a story. */
const ABSTRACT = /^(?:an? |the |just |about |my )?(?:luck|talent|magic|motivation|willpower|discipline|genius|money|connections|hustle|(?:hard )?work|fate|chance|accident|coincidence|skills?|timing|genetics|secret|hacks?|perfection|strategy|algorithm|confidence)$/i;
/** "It wasn't luck. It wasn't talent. It was mindset." */
export const wasntWasnt = shape(
  pivotLook,
  `\\b(it|this|that)${DENIES} (${END_OF_THOUGHT}{1,40})[.,!] (?:(?:it|this|that)${DENIES}|not) (${END_OF_THOUGHT}{1,40})[.,!] (?:it|this|that)('s| is| was)(?= )`,
  (match) => {
    const end = match.index + match[0].length;
    if (!ABSTRACT.test(match[2]!) || !ABSTRACT.test(match[3]!)) return null;
    return { ...pivotLook, start: match.index, end, edits: [{ start: match.index + match[1]!.length, end, text: match[4]!.toLowerCase() }] };
  },
);

/** "You don't need more time. You need a system." Nobody said they did. */
export const dontNeed = shape(
  pivotLook,
  `\\b(you|we|they|i) (?:don't|do not) need ((?:more |another |an? |the )?(?:bigger |better |perfect |new )?[\\w-]+)(?:${JOINER} ?|[.!] )\\1 (?:just |only |really )?need(?= )`,
  (match, reading, kind) => (NOT_NEEDED.test(match[2]!) ? swapAll(match, reading, kind, `${match[1]!.toLowerCase().replace(/^i$/, "I")} need`) : null),
);
const NOT_NEEDED =
  /\b(?:time|motivation|discipline|talent|permission|perfection|followers|budget|content|ideas?|inspiration|confidence|money|luck|willpower|hours|experience|strategy|tools?|hacks?|courses?)$/i;

/** "Not just a phase" says it isn't one, so "it's a phase" would be the opposite. */
const BELITTLED = /\b(?:phase|trend|fad|hobby|dream|luxury|joke|gimmick|diet|number|coincidence|slogan|buzzword|excuse|chore|job|game|quick fix|nice-to-have|afterthought)\b/i;

/**
 * The second half is what they mean, so it takes the first one's place. When it
 * is all trumpet and the first half names the thing, the plain name stays:
 * "This isn't just a planner. It's a movement." is a planner. A figure in the
 * first half stays whatever happens.
 */
function pivotToSecondHalf(reading: Reading, start: number, end: number, negative: string, about: boolean, first?: string): Tell | null {
  const be = BE[negative.toLowerCase()]!;
  const second = revealAfter(reading, end);
  const isEmpty = saysNothing(reading, second, { grand: true });
  const firstAt = first === undefined ? start : start + reading.flat.slice(start, end).indexOf(first);
  const firstEnd = first === undefined ? end : firstAt + first.length;
  const figures = hasFact(reading, { start: firstAt, end: firstEnd });
  if (figures && (about || first === undefined)) return null;

  const pointsAtThing = /\b(?:this|it|that|these|they)$/i.test(before(reading, start, 12).trimEnd());
  const names = first !== undefined && /^(?:an? |the |my |your )/i.test(first) && !BELITTLED.test(first) && !saysNothing(reading, { start: firstAt, end: firstEnd }, { grand: true });
  if (figures || (names && pointsAtThing && isEmpty)) {
    const rest = isEmpty ? { start: firstEnd, end: second.end, text: "" } : { start: firstEnd, end, text: " and" };
    return { ...pivotLook, start, end, edits: [{ start, end: firstAt, text: `${be} ` }, rest] };
  }
  return { ...pivotLook, start, end, edits: [{ start, end, text: about ? `${be} about` : be }] };
}

/** "Not only fast but also cheap" is "fast and cheap". */
export const notOnly = shape(
  pivotLook,
  `\\bnot (only|just|merely|simply) (${END_OF_THOUGHT}{1,90}?),? but (also |rather |even )?`,
  (match, reading) => {
    const end = match.index + match[0].trimEnd().length;
    const firstAt = match.index + 4 + match[1]!.length + 1;
    const firstEnd = firstAt + match[2]!.length;
    const second = revealAfter(reading, end);
    const isPlainNot = match[1]!.toLowerCase() !== "only" && !match[3];
    if (isPlainNot && !saysNothing(reading, { start: end, end: second.end }, { grand: true })) return null;
    if (/^(?:does|do|did|is|are|was|were|can|will|has|have)\b/i.test(match[2]!)) return null;
    return {
      ...pivotLook,
      start: match.index,
      end,
      edits: [
        { start: match.index, end: firstAt, text: "" },
        { start: firstEnd, end, text: " and" },
      ],
      reveal: { start: firstEnd, end: second.end },
    };
  },
);

/** "Not only does it save time, but it also cuts costs." */
export const notOnlyDoes = shape(
  pivotLook,
  `\\bnot only (does|do|did|is|are|was|were|can|will|has|have) ((?:this|that|the|my|your|our|these|those) [\\w'-]+|it|they|we|you|i|he|she) (?:([a-z]+)\\b)?(${END_OF_THOUGHT}{0,90}?)${JOINER} ?(?:but )?(${PRONOUN})('\\w+)?( also)?(?= )`,
  (match, reading) => {
    const [whole, aux = "", subject = "", verb = "", rest = ""] = match;
    const key = aux.toLowerCase();
    const plain = /^do(?:es)$/.test(key) ? thirdPerson(verb) : key === "do" ? verb : key === "did" ? pastTense(verb) : `${key} ${verb}`.trim();
    const end = match.index + whole!.length;
    const joinAt = match.index + whole!.length - (match[7]?.length ?? 0) - (match[6]?.length ?? 0) - match[5]!.length;
    const restEnd = match.index + whole!.lastIndexOf(rest) + rest.length;
    const start = match.index;
    const verbEnd = start + `not only ${aux} ${subject} ${verb}`.trimEnd().length;
    return {
      ...pivotLook,
      start,
      end,
      edits: [
        { start, end: verbEnd, text: likeCase(whole!.slice(0, 1), `${subject.toLowerCase() === "i" ? "I" : subject.toLowerCase()} ${plain}`) },
        { start: rest ? restEnd : verbEnd, end: joinAt, text: ", and " },
        ...(match[7] ? [{ start: end - match[7].length, end, text: "" }] : []),
      ],
      reveal: { start: rest ? restEnd : verbEnd, end: revealAfter(reading, end).end },
    };
  },
);
