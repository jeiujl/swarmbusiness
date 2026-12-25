import { DANGLING_WORDS } from "../../lexicons/words";
import type { Span } from "../../types";
import { change, type Draft, type NotedEdit, type Touch } from "./draft";
import { isVerb, leansOnAnother, standsAlone } from "./grammar";
import { hasFact, saysNothing } from "./hollow";
import { TIDY, capitalAt, mend } from "./mend";
import { readDraft, wordsBetween, type Reading } from "./read";
import { dropSentences, flagsIn, isCut, isNumbered, keysOf, touchedSentences, type TouchedSentence } from "./touched";

/** Repairs for sentences that lost a part: empty ends, loose halves, and stumps. */

const set = (text: string): ReadonlySet<string> => new Set(text.split(/\s+/).filter(Boolean));

/** Words a sentence can't stop on when the rest of it has been cut. */
const NEEDS_MORE = set(`
  want wants wanted wanting need needs needed try tries tried trying love loves loved like likes hope hopes hoped plan plans
  planned planning decide decided learn learns learned learning start starts started begin begins began able ready how way
  ways time going goes chance opportunity designed built meant supposed proud happy excited allow allows help helps helped
  ask asks asked takes took easy easier hard harder best aim aims goal goals mission looking look struggle struggling deal
  dealing comes filled packed obsessed about more most less enough too
`);
const TAIL_STARTERS = set("to with while by for that which and so helping allowing enabling letting making giving designed built made");

/* ---------------------------- Second halves ---------------------------- */

/** Settles each "it's Y" from a contrast pivot: cut when it is all trumpet, joined on when it says something. */
export function settleReveals(draft: Draft): Draft {
  if (draft.reveals.length === 0) return draft;
  const reading = readDraft(draft.text);
  const edits = draft.reveals.flatMap((reveal): NotedEdit[] => {
    const { start, end, flagIds } = reveal;
    if (saysNothing(reading, reveal, { grand: true })) return [{ start, end, text: "", flagIds }];
    const joiner = /^[ \t]*[,;\u2014\u2013-][ \t]*(?:but )?/.exec(reading.flat.slice(start, end))?.[0];
    if (!joiner || /^and\b/i.test(reading.flat.slice(start + joiner.length))) return [];
    return [{ start, end: start + joiner.length, text: ", and ", flagIds, ...TIDY }];
  });
  return mend({ ...change(draft, edits), reveals: [] });
}

/** After a cut, "This" or "Leadership" may be all that is left. */
function dropStumps(draft: Draft): Draft {
  const reading = readDraft(draft.text);
  const stumps = touchedSentences(draft, reading).filter((sentence) => {
    const keys = sentence.words.map((word) => word.key);
    const lastWord = sentence.words.at(-1)?.start ?? sentence.end;
    const lostItsEnd = sentence.touches.some((touch) => isCut(touch) && touch.start > lastWord);
    // "Want crispy potatoes?" is short, and finished.
    if (keys.length > 2 && reading.flat[sentence.end - 1] === "?") return false;
    const isStump = keys.length > 0 && keys.length < 4 && !keys.some(isVerb) && !standsAlone(keys);
    return lostItsEnd && isStump && !hasFact(reading, sentence) && !isNumbered(reading, sentence);
  });
  return dropSentences(draft, stumps);
}

/* ---------------------------- Half sentences --------------------------- */

const clausesOf = (reading: Reading, { start, end }: Span): Span[] => {
  const spans: Span[] = [];
  let from = start;
  for (const match of reading.flat.slice(start, end).matchAll(/[,;:\u2014\u2013()]|[.!?\u2026]+["')\]]*$/g)) {
    spans.push({ start: from, end: start + match.index });
    from = start + match.index + match[0].length;
  }
  if (from < end) spans.push({ start: from, end });
  return spans.filter((item) => item.end > item.start);
};

/** "If you're looking for a quick dinner, look no further" leaves half a sentence behind. */
function leftHanging(draft: Draft, reading: Reading): TouchedSentence[] {
  return touchedSentences(draft, reading).filter((sentence) => {
    const first = sentence.words[0];
    if (!first || !leansOnAnother(first.key) || !sentence.touches.some(isCut)) return false;
    return !clausesOf(reading, sentence).some((clause) => standsAlone(keysOf(reading, clause)));
  });
}

const FEELS =
  "looking|struggling|tired|ready|trying|new|stuck|after|worried|nervous|unsure|confused|curious|dreaming|thinking|planning|about to|scared|bored";
const IF_YOU = new RegExp(`^if you(?:(?:'re| are) (?=(?:${FEELS})\\b)| (?=(?:need|want|love|like|hate|have|own|run)\\b))`, "i");

/** Makes a line of what is left: "Looking for a quick dinner?" or "40 settings." */
function finishHalves(draft: Draft): Draft {
  const reading = readDraft(draft.text);
  const edits = leftHanging(draft, reading).flatMap(({ start, end, touches }): NotedEdit[] => {
    const flagIds = flagsIn(touches);
    const text = reading.flat.slice(start, end);
    const lead = IF_YOU.exec(text)?.[0].length;
    if (lead) {
      const stop = /[.!\u2026]*$/.exec(text)![0].length;
      return [
        { start, end: start + lead, text: "", flagIds, ...TIDY },
        capitalAt(draft.text, start + lead, flagIds),
        { start: end - stop, end, text: "?", flagIds, ...TIDY },
      ];
    }
    const counted = /^(?:with|from) (?:over |more than |around |about )?(?=\d)/i.exec(text)?.[0].length;
    if (counted) return [{ start, end: start + counted, text: "", flagIds, ...TIDY }];
    return [];
  });
  return change(draft, edits);
}

function dropHalves(draft: Draft): Draft {
  const reading = readDraft(draft.text);
  // "From choosing a primer to sanding the edges" is fine as a line of its own. "From big days to small ones" isn't.
  const isLine = (sentence: Span) => hasFact(reading, sentence) || /^from \w+ing\b.+\bto \w+ing\b/i.test(reading.flat.slice(sentence.start, sentence.end));
  return dropSentences(draft, leftHanging(draft, reading).filter((sentence) => !isLine(sentence)));
}

/* ---------------------------- Empty ends ------------------------------- */

function canStopAfter(reading: Reading, head: Span): boolean {
  const keys = keysOf(reading, head);
  const last = keys.at(-1);
  if (!last || NEEDS_MORE.has(last)) return false;
  const isObject = /^(?:it|them|you|me|us|him|her|this|that|these|those|one)$/.test(last);
  if (DANGLING_WORDS.has(last) && !isObject) return false;
  return standsAlone(keys) && !saysNothing(reading, head);
}

/** A flagged phrase can take a few plain words with it, not half a paragraph. */
const LONGEST_RUN_UP = 8;

/** The earliest point where everything up to the end of the clause is empty and the front still stands. */
function emptyEnd(reading: Reading, clause: Span, touch: Touch): Span | null {
  const words = wordsBetween(reading.words, clause.start, clause.end);
  const flagged = words.findIndex((word) => word.end > touch.start);
  for (const [index, word] of words.entries()) {
    if (word.start > touch.start) return null;
    if (index < 2 || flagged - index > LONGEST_RUN_UP || !TAIL_STARTERS.has(word.key)) continue;
    const tail = { start: word.start, end: clause.end };
    if (saysNothing(reading, tail) && canStopAfter(reading, { start: clause.start, end: word.start })) return tail;
  }
  return null;
}

/** Nobody's sentence has more tells than this. Without a limit, junk input would take seconds. */
const MOST_TELLS = 12;

/** "Track your invoices and elevate your brand" keeps the invoices. A plain word like "robust" never costs a sentence its ending. */
function cutEmptyEnds(draft: Draft): Draft {
  const reading = readDraft(draft.text);
  const edits = touchedSentences(draft, reading).flatMap((sentence): NotedEdit[] => {
    if (saysNothing(reading, sentence)) return [];
    const clauses = clausesOf(reading, sentence);
    return sentence.touches.slice(0, MOST_TELLS).flatMap((touch): NotedEdit[] => {
      if (isCut(touch) || !touch.vague) return [];
      const at = clauses.findIndex((clause) => clause.start <= touch.start && touch.end <= clause.end);
      const clause = clauses[at];
      if (!clause) return [];
      const others = clauses.filter((_, index) => index !== at);
      const flagIds = flagsIn([touch]);
      const canGo = at > 0 && saysNothing(reading, clause) && others.some((other) => standsAlone(keysOf(reading, other)));
      if (canGo) return [{ start: clause.start, end: clause.end, text: "", flagIds }];
      const tail = emptyEnd(reading, clause, touch);
      return tail ? [{ ...tail, text: "", flagIds }] : [];
    });
  });
  return edits.length > 0 ? mend(change(draft, edits)) : draft;
}

/**
 * "Elevate your brand with this free template" comes down to "Try this free template".
 * If what gets better is worth a mention, it moves: "Try a pinch of salt for your morning coffee".
 */
export function tryInstead(draft: Draft): Draft {
  const reading = readDraft(draft.text);
  const edits = touchedSentences(draft, reading).flatMap((sentence): NotedEdit[] => {
    const { start } = sentence;
    const order = sentence.touches.find((touch) => touch.vague && touch.start === sentence.words[0]?.start);
    const text = reading.flat.slice(start, sentence.end);
    const [offer, lead, what] = /^(\S+(?: up)? )((?:your|the|their) (?:[\w'-]+ ){1,4}?)with (?=(?:our|my|this|these|the|an?) )/i.exec(text) ?? [];
    if (!order || !offer || !lead || !what) return [];
    const { flagIds } = order;
    const stop = start + /[.!\u2026]*(?:[ \t]*[\p{Extended_Pictographic}\uFE0F\u200D])*$/u.exec(text)!.index;
    if (saysNothing(reading, { start: start + offer.length, end: stop })) return [];
    const swapped = { start, end: start + offer.length, text: /^\p{Lu}/u.test(offer) ? "Try " : "try ", flagIds, ...TIDY };
    if (saysNothing(reading, { start: start + lead.length, end: start + lead.length + what.length })) return [swapped];
    // "This pasta, which I learned in Oslo" has no good place for it.
    const thing = reading.flat.slice(start + offer.length, stop);
    const hasRoom = thing.length < 90 && !/[;:()\u2014\u2013.!?]|, (?:which|who|where|so|because|but|when|if|from|made|and (?:i|we|you|it|they|then))\b/i.test(thing);
    return hasRoom ? [swapped, { start: stop, end: stop, text: ` for ${what.trimEnd()}`, flagIds, ...TIDY }] : [];
  });
  return change(draft, edits);
}

/** One round of repairs. */
export const mendParts = (draft: Draft): Draft => dropHalves(finishHalves(dropStumps(cutEmptyEnds(draft))));
