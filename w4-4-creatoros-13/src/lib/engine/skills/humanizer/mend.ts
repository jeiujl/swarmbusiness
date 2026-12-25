import { capitalize } from "../../text";
import { change, type Draft, type NotedEdit, type Touch } from "./draft";
import { article, leansOnAnother } from "./grammar";

/** Tidies the text around every place something was cut. Untouched text is never looked at. */

const NEAR = 80;
export const TIDY = { quiet: true, mended: true, capital: false } as const;
const JOINERS = "[ \\t]*[,;:\\u2014\\u2013-]+[ \\t]*";
const LEADING = new RegExp(`^(?:${JOINERS})+`);
const TRAILING = new RegExp(`(?:${JOINERS})+$`);
/** A cut can leave one of these holding on to nothing. */
const DANGLING =
  /[ \t]+(?:and|or|but|so|because|with|to|for|that|which|who|while|as|of|by|if|when|then|the|a|an|your|my|our|is|are|was|were|in|on|at|from|be|it's|that's|here's)$/i;
const SENTENCE_START =
  /(?:^|\n|[.!?\u2026:]["')\]]*(?:[ \t]*[\p{Extended_Pictographic}\u200D\uFE0F\u{1F3FB}-\u{1F3FF}]+)*|^[ \t]*["'(]|[ \t]["'(]|(?:^|\n)[ \t]*(?:[-*\u2022]|\d{1,2}[.)]))[ \t]*$/u;
const SENTENCE_END = /^[ \t]*(?:$|\n|[.!?\u2026)])/;
/** "But remember:" */
const RUN_UP = /[^.!?\u2026\n]*:[ \t]*$/;
const ONLY_EMOJI = /^(?:[\p{Extended_Pictographic}\u200D\uFE0F\u{1F3FB}-\u{1F3FF}\u{1F1E6}-\u{1F1FF}]|[ \t])+(?=\r?\n|$)/u;

interface Hole {
  /** Text to leave out on either side of the cut. */
  start: number;
  end: number;
  text: string;
  /** Where the next word starts, when it needs a capital now. */
  capitalAt?: number;
  /** The whole sentence is gone. */
  emptied?: boolean;
}

/** "If you post a lot, X, people notice" keeps one comma. "My laptop, X, died" needs none. */
function keepsComma(left: string): boolean {
  const clause = /[^.!?\n]*$/.exec(left)![0].trim();
  return leansOnAnother(/^[\p{L}']+/u.exec(clause.toLowerCase())?.[0] ?? "");
}

function holeAt(text: string, touch: Touch): Hole {
  const at = touch.start;
  const left = text.slice(Math.max(0, at - NEAR), at);
  const right = text.slice(at, at + NEAR);
  const gapLeft = /[ \t]*$/.exec(left)![0].length;
  const gapRight = /^[ \t]*/.exec(right)![0].length;
  const isStart = SENTENCE_START.test(left);
  const isEnd = SENTENCE_END.test(right);
  const spaceBefore = left.trim() !== "" && !/\n[ \t]*$/.test(left) ? " " : "";

  if (isStart && isEnd) {
    const spoken = /^[ \t]*[.!?\u2026]+["')\]]*/.exec(right)?.[0].length ?? gapRight;
    // An emoji with a line to itself was reacting to what is gone, and so was "But remember:".
    const stop = spoken + (spaceBefore ? 0 : (ONLY_EMOJI.exec(right.slice(spoken))?.[0].length ?? 0));
    const runUp = RUN_UP.exec(left)?.[0].length ?? gapLeft;
    const goesOn = /^[ \t]*\S/.test(right.slice(stop));
    const restAt = stop + /^[ \t]*/.exec(right.slice(stop))![0].length;
    const hasLineToItself = /^\s*$|\n[ \t]*$/.test(left.slice(0, left.length - runUp));
    return { start: at - runUp, end: at + restAt, text: goesOn && !hasLineToItself ? " " : "", emptied: true };
  }
  if (isStart) {
    const lead = Math.max(LEADING.exec(right)?.[0].length ?? 0, gapRight);
    const next = at + lead;
    const needsCapital = touch.capital && /^["'(]?\p{Ll}/u.test(text.slice(next, next + 2));
    return { start: at - gapLeft, end: next, text: /[("']$/.test(left.trimEnd()) ? "" : spaceBefore, capitalAt: needsCapital ? next : undefined };
  }
  if (isEnd) {
    let kept = left.replace(TRAILING, "").trimEnd();
    while (DANGLING.test(kept)) kept = kept.replace(DANGLING, "").replace(TRAILING, "").trimEnd();
    return { start: at - (left.length - kept.length), end: at + gapRight, text: "" };
  }
  const commaLeft = /,[ \t]*$/.test(left);
  const commaRight = /^[ \t]*,/.test(right);
  if (commaRight) {
    const end = at + /^[ \t]*,[ \t]*/.exec(right)![0].length;
    const start = at - (commaLeft ? /,[ \t]*$/.exec(left)![0].length : gapLeft);
    return { start, end, text: commaLeft && !keepsComma(left.replace(/,[ \t]*$/, "")) ? " " : ", " };
  }
  return { start: at - gapLeft, end: at + gapRight, text: " " };
}

/** Capitalises the word that starts at `at`. */
export function capitalAt(text: string, at: number, flagIds: readonly string[]): NotedEdit {
  const word = /^["'(]?[\p{L}\p{M}'\u2019-]+/u.exec(text.slice(at, at + NEAR))?.[0] ?? "";
  return { start: at, end: at + word.length, text: capitalize(word), flagIds, ...TIDY };
}

/** Takes the empty line with it when everything on a line has gone. */
function closeGaps(draft: Draft): Draft {
  const { text } = draft;
  const edits = draft.touches.flatMap(({ start, end, flagIds }) => {
    if (start !== end) return [];
    const above = /(?:\r?\n[ \t]*)*$/.exec(text.slice(0, start).slice(-NEAR))![0];
    const below = /^(?:[ \t]*\r?\n)*[ \t]*/.exec(text.slice(start, start + NEAR))![0];
    const isTop = start - above.length === 0;
    const isBottom = start + below.length === text.length;
    if (!isTop && !isBottom && (!above.includes("\n") || !below.includes("\n"))) return [];
    if (isTop) return below ? [{ start: 0, end: start + below.length, text: "", flagIds, ...TIDY }] : [];
    if (isBottom) return above ? [{ start: start - above.length, end: text.length, text: "", flagIds, ...TIDY }] : [];
    const breaks = (part: string) => part.split("\n").length;
    return breaks(above) >= breaks(below)
      ? [{ start, end: start + below.length, text: "", flagIds, ...TIDY }]
      : [{ start: start - above.length, end: start, text: "", flagIds, ...TIDY }];
  });
  return edits.length > 0 ? change(draft, edits) : draft;
}

/** "An innovative tool" became "an new tool". */
function fixArticles(draft: Draft): Draft {
  const { text } = draft;
  const edits = draft.touches.flatMap(({ start, flagIds }) => {
    const found = /(?:^|[^\p{L}'])(an?)[ \t]+$/iu.exec(text.slice(Math.max(0, start - 8), start));
    const next = /^[ \t]*([\p{L}\p{N}][\p{L}\p{N}-]*)/u.exec(text.slice(start, start + NEAR))?.[1];
    if (!found || !next) return [];
    const right = article(next);
    if (found[1]!.toLowerCase() === right) return [];
    const at = start - (found[0].length - found[0].toLowerCase().indexOf("a"));
    return [{ start: at, end: at + found[1]!.length, text: /^A/.test(found[1]!) ? capitalize(right) : right, flagIds, ...TIDY }];
  });
  return edits.length > 0 ? change(draft, edits) : draft;
}

/** One pass over the cuts. Two that sit side by side are done one after the other. */
function mendHoles(draft: Draft): Draft {
  const { text } = draft;
  const edits: NotedEdit[] = [];
  let reached = 0;
  const touches = draft.touches.map((touch) => {
    if (touch.start !== touch.end || touch.mended) return { ...touch, mended: true };
    const hole = holeAt(text, touch);
    if (hole.start < reached) return touch;
    edits.push({ start: hole.start, end: hole.end, text: hole.text, flagIds: touch.flagIds, ...TIDY });
    reached = Math.max(hole.end, touch.start + 1);
    if (hole.capitalAt !== undefined) {
      const capital = capitalAt(text, hole.capitalAt, touch.flagIds);
      edits.push(capital);
      reached = capital.end;
    }
    return { ...touch, mended: true, quiet: touch.quiet || Boolean(hole.emptied) };
  });
  return change({ ...draft, touches }, edits);
}

const MOST_IN_A_ROW = 5;

/** Mends spaces, commas, capitals and "a" or "an" around every new cut. */
export function mend(draft: Draft): Draft {
  let current = draft;
  for (let round = 0; round < MOST_IN_A_ROW && current.touches.some((touch) => !touch.mended); round++) current = mendHoles(current);
  return fixArticles(closeGaps(current));
}
