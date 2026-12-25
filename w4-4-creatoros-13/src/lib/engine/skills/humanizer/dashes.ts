import type { Span, VoiceProfile } from "../../types";
import { toneOf } from "../../voice-kit";
import { change, type Draft, type NotedEdit } from "./draft";
import { standsAlone } from "./grammar";
import { TIDY, capitalAt } from "./mend";
import { readDraft, spanAt, wordsBetween, type Reading } from "./read";

/** Puts a full stop, a comma or a colon where a dash was, whichever the two sides call for. */

const RUNS_ON = /^(?:because|if|when|while|with|without|though|although|until|unless|where|since)$/;
const TAKES_COMMA = /^(?:and|but|so|or|not|even|especially|like|including|plus|then|which|who|yet|nor|just|mostly|usually|often|always|never|maybe|probably|all|both)$/;
/** "One thing" and "the result" are pointing at what comes next. */
const POINTS_AHEAD = /\b(?:one|two|three|four|five|\d+|same|this|only|simple|real|biggest|best|main) (?:\w+ )?(?:thing|things|reason|reasons|rule|rules|problem|catch|trick|tip|tips|lesson|answer|question|word|result|mistake|goal|job|step|steps)$|^(?:the |my )?(?:result|problem|catch|trick|tip|lesson|answer|verdict|rule|truth|step \w+|day \w+|part \w+)$/i;

const keysIn = (reading: Reading, { start, end }: Span) => wordsBetween(reading.words, start, end).map((word) => word.key);

interface Mark {
  text: string;
  capital?: boolean;
}

function markFor(reading: Reading, left: Span, right: Span, punchy: boolean): Mark {
  const keys = keysIn(reading, right);
  const first = keys[0];
  if (!first) return { text: "" };
  if (RUNS_ON.test(first)) return { text: " " };
  if (TAKES_COMMA.test(first)) return { text: ", " };
  if (POINTS_AHEAD.test(reading.flat.slice(left.start, left.end).trim())) return { text: ": " };
  if (!standsAlone(keys)) return { text: ", " };
  if (!standsAlone(keysIn(reading, left))) return { text: ": " };
  // Most people don't open a sentence on a figure. Someone who talks in short lines does.
  return /^\d/.test(first) && !punchy ? { text: ", and " } : { text: ". ", capital: true };
}

/** "The pan — a cheap one — lasted": both dashes hold an aside. */
function isAside(reading: Reading, left: Span, middle: Span, right: Span): boolean {
  const keys = keysIn(reading, middle);
  const goesOn = /^\s*\p{Ll}/u.test(reading.flat.slice(right.start, right.start + 4));
  return keys.length > 0 && keys.length <= 12 && goesOn && (!standsAlone(keys) || !standsAlone(keysIn(reading, left)));
}

function dashesIn(reading: Reading, sentence: Span): number[] {
  return [...reading.flat.slice(sentence.start, sentence.end).matchAll(/\u2014|[^\S\n]\u2013(?=[^\S\n])/g)].map((match) => sentence.start + match.index + match[0].length - 1);
}

/** The dash and the spaces on either side of it. */
function reach(text: string, at: number): Span {
  let start = at;
  let end = at + 1;
  while (start > 0 && /[^\S\n]/.test(text[start - 1]!)) start--;
  while (end < text.length && /[^\S\n]/.test(text[end]!)) end++;
  return { start, end };
}

/** Someone who talks in short lines gets a full stop where a flowing voice gets "and". */
const PUNCHY = 60;

export function replaceDashes(draft: Draft, voice: VoiceProfile | undefined): Draft {
  if (draft.dashes.length === 0) return draft;
  const reading = readDraft(draft.text);
  const flagsAt = new Map(draft.dashes.map((dash) => [dash.at, dash.flagIds]));
  const edits: NotedEdit[] = [];
  const done = new Set<number>();
  const found = new Map<Span, number[]>();

  for (const { at, flagIds } of draft.dashes) {
    const sentence = spanAt(reading.sentences, at);
    if (!sentence || done.has(at)) continue;
    const all = found.get(sentence) ?? dashesIn(reading, sentence);
    found.set(sentence, all);
    const index = all.indexOf(at);
    const next = all[index + 1];
    const left = { start: all[index - 1] === undefined ? sentence.start : all[index - 1]! + 1, end: at };
    const right = { start: at + 1, end: next ?? sentence.end };
    const place = reach(draft.text, at);

    if (next !== undefined && flagsAt.has(next) && isAside(reading, left, right, { start: next + 1, end: sentence.end })) {
      const hasComma = draft.text.slice(right.start, right.end).includes(",");
      edits.push({ ...place, text: hasComma ? " (" : ", ", flagIds, ...TIDY });
      edits.push({ ...reach(draft.text, next), text: hasComma ? ") " : ", ", flagIds: flagsAt.get(next)!, ...TIDY });
      done.add(next);
      continue;
    }
    const mark = markFor(reading, left, right, toneOf(voice, "punchy") >= PUNCHY);
    edits.push({ ...place, text: mark.text, flagIds, ...TIDY });
    if (mark.capital) edits.push(capitalAt(draft.text, place.end, flagIds));
  }
  return change(draft, edits);
}
