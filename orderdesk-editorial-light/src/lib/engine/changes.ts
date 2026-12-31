import type { Matcher } from "@/lib/engine/match";
import { names, type Piece } from "@/lib/engine/pieces";

/** Second thoughts: "make that 12", "scratch the 30 amp", "double the wire", "2 more of the straps". */

export type Cue =
  /** The count or the item is something else now. */
  | "set"
  | "more"
  | "double"
  | "halve"
  | "remove"
  /** Nothing they asked for is wanted any more. */
  | "cancel";

/** Only "the", "that" and the like make a verb of "drop", "switch" or "double": there are drop-in anchors, too. */
const ONE = "(?:the|that|this|those|these|them|it|my|all|both|el|la|los|las)";
const CANCEL =
  /\b(?:cancel|disregard|ignore|scrap|kill|hold off on|cancela\w{0,2}) (?:(?:this|that|the|my|our|all|la|el)\s)?(?:whole |entire |last |previous |earlier )?(?:order|everything|all of it|request|rfq|quote|email|e-mail|message|text|po\b|pedido|orden)/;
/** "Drop it at gate 4", "drop the stuff off": that is where it goes. */
const ELSEWHERE = "(?: [a-z0-9/-]{1,14}){0,3} (?:at|off|by|in|on|with|to|there|here|outside|behind|near|down|over|today|tomorrow|before|after)\\b";
const REMOVE = new RegExp(
  String.raw`\b(?:(?:scratch|cancel|never ?mind|nvm|forget(?: about)?|remove|delete) |(?:skip|drop|leave (?:off|out)|take (?:off|out)|lose|nix|strike|kill|hold off on|quita) ${ONE}\b(?!${ELSEWHERE})|hold ${ONE} (?:[a-z0-9/#.-]{1,14} ){1,4}(?:for now|off|until|till)\b|hold (?:off on )?(?:that|this|the last) one\b(?= ?(?:[.,;)]|$))|(?:wait|actually|oh|sorry)[,. ]{1,3}no (?!make|wait|it|that|i\b|we\b|the\b|not\b|sorry|\d)[a-z]|(?:take|leave|strike|pull|cross) ${ONE} (?:[a-z0-9/#.-]{1,14} ){0,4}(?:off|out)\b(?! (?:at|by|to|front|back|there|on the))|(?:don't|do not|won't|no longer) need |ya no (?:ocupo|necesito|quiero)|(?:scratch|nvm|never ?mind)[,.]?$)`,
);
/** "12 not 10", "6 of the BR115 not 4". */
const NOT_THAT = String.raw`\b\d{1,5} (?:[a-z0-9/-]{1,14} ){0,4}(?:not|instead of|rather than) \d{1,5}\b`;
/** "But only 2 of the 60s this time." */
const ONLY_SOME = String.raw`\b(?:only|just) (?:(?:need|want|take|send|do|get) )?(?:\d{1,4}|half|one|two|three|four|five|six|ten) of (?:the|those|these|them)\b`;
const SET = new RegExp(
  String.raw`\b(?:(?:make|change|bump|(?<!\b(?!and |please |then |so |to |you |just |can |we |i )[a-z0-9/-]{1,16} )switch) (?:${ONE}|line|item)\b|actually|correction|(?:no|oh|oops|sorry|wait)[ ,]{0,2}(?:wait|sorry|make|i mean|i meant)|i meant?|should(?:'ve| have)? be(?:en)?|let's (?:do|go with|make|say)|better (?:make|do|get)|call it \d|instead|on second thought|mejor|que sean)\b|^\W{0,3}(?:edit|update|updated|change|revised|revision|cambio|correccion) ?:|${NOT_THAT}|${ONLY_SOME}`,
);
const MORE = /\b(?:\d{1,5}|couple|few|one|two|three|four|five|six|dozen) (?:\w{1,12} )?(?:more|mas)\b/;
const DOUBLE = new RegExp(String.raw`\b(?:double|twice)(?: up)?(?: on)? (?:${ONE}|everything)\b`);
const HALVE = /\b(?:half (?:as many|of the|the (?!size))|halve)\b/;

/** "The BR120 should be 12": the goods in front of it are what changes. */
export const SAYS_SHOULD = /^should\b/;

/** Where a second thought starts inside a row: "12 QO120 make that 15". */
export const CUE_START = /^(?:make (?:that|it)|actually|scratch that|(?:no|oh|oops)[ ,]{1,2}(?:wait|make|sorry)|wait[ ,]|correction|i meant?|should(?:'ve| have)? be(?:en)?|better make|mejor que sean)\b/;

export function cueIn(text: string): Cue | null {
  if (CANCEL.test(text)) return "cancel";
  if (REMOVE.test(text)) return "remove";
  if (DOUBLE.test(text)) return "double";
  if (HALVE.test(text)) return "halve";
  if (SET.test(text)) return "set";
  return MORE.test(text) ? "more" : null;
}

/** "2/0 ... no scratch that": what they take back is what they were about to ask for, at `goods` in the same words. */
export function takesBackItself(text: string, goods: number): boolean {
  const said = REMOVE.exec(text);
  return said !== null && goods >= 0 && goods < said.index;
}

export interface Change {
  cue: Cue;
  /** The words of it, read like any other line: the count, and what it is about. */
  piece: Piece;
  /** It says "that" or "it", which is the line just before. */
  back: boolean;
  /** "Double everything": it is about the whole list. */
  all: boolean;
}

/** What a change needs to know of a line, and may alter. */
export interface Changeable {
  piece: Piece;
  /** What changed, for the person checking: "Changed from 10 to 12 further down." */
  changed: string | null;
}

/** The line a change is about. */
export function targetOf<Line extends Changeable>(lines: Line[], { piece, back }: Pick<Change, "piece" | "back">, matcher: Matcher): Line | null {
  if (!names(piece)) return lines.at(-1) ?? null;
  const same = piece.answer.match && lines.findLast((line) => line.piece.answer.match?.item === piece.answer.match!.item);
  if (same) return same;
  const picked = matcher.pick(piece.ask, lines.map((line) => line.piece.answer.match?.item ?? null));
  if (picked !== null) return lines[picked];
  const words = new Set(piece.tokens.map((token) => token.value));
  return lines.findLast((line) => line.piece.tokens.some((token) => token.kind === "unknown" && words.has(token.value))) ?? (back ? (lines.at(-1) ?? null) : null);
}

/** "Make the 100 amp fuses 60 amp": the line that is the one, and what it turns into. */
function turnedBy<Line extends Changeable>(lines: Line[], { piece, back }: Change, matcher: Matcher): { line: Line; piece: Piece } | null {
  if (piece.ask.parts.length > 0) return null;
  let best: { line: Line; piece: Piece; agreeing: number } | null = null;
  for (const line of lines) {
    const item = line.piece.answer.match?.item;
    const turned = item && matcher.turned(piece.ask, item);
    const agreeing = (turned?.agreeing ?? 0) + (back && line === lines.at(-1) ? 1 : 0);
    if (turned && agreeing > (best?.agreeing ?? 0)) best = { line, piece: { ...line.piece, ask: turned.ask, answer: turned.answer, tokens: piece.tokens }, agreeing };
  }
  return best;
}

/** Sure enough of an item to put it in the place of another. */
const SURE = 70;
const count = (qty: number | null) => (qty === null ? "no count" : String(qty));

/**
 * Applies a change to the lines read so far. Answers false when it is about none
 * of them, so that it may be a line of its own: "actually, 6 QO130 too".
 */
export function applyChange<Line extends Changeable>(lines: Line[], change: Change, matcher: Matcher): boolean {
  const { cue, piece, back } = change;
  if (cue === "cancel") {
    lines.length = 0;
    return true;
  }
  const { qty, unit } = piece.reading;
  if (change.all && lines.length > 1 && (cue === "double" || cue === "halve")) {
    for (const line of lines) applyChange([line], { ...change, all: false }, matcher);
    return true;
  }
  const turned = cue === "set" && qty === null ? turnedBy(lines, change, matcher) : null;
  if (turned) {
    const [was, now] = [turned.line.piece, turned.piece].map((one) => one.answer.match!.item.sku.mpn);
    turned.line.piece = turned.piece;
    turned.line.changed = `Changed from ${was} to ${now} in another sentence.`;
    return true;
  }
  const line = targetOf(lines, change, matcher);
  if (!line) return cue === "remove";
  const was = line.piece.reading.qty;
  const set = (now: number, words: string) => {
    line.changed = words;
    line.piece = { ...line.piece, reading: { ...line.piece.reading, qty: now, unit: unit ?? line.piece.reading.unit, vague: null, how: null } };
  };
  switch (cue) {
    case "remove":
      lines.splice(lines.indexOf(line), 1);
      return true;
    case "double":
      if (was !== null) set(was * 2, `Doubled from ${was} further down.`);
      return true;
    case "halve":
      if (was !== null) set(Math.ceil(was / 2), `Cut from ${was} to ${Math.ceil(was / 2)} further down.`);
      return true;
    case "more":
      if (qty === null || !(names(piece) || back)) return false;
      set((was ?? 0) + qty, `${qty} more were added further down, on top of ${count(was)}.`);
      return true;
    default: {
      const named = piece.answer.match;
      // "Make the 6305s 6": words that point at a line and would find nothing sure alone name no other item.
      const other = names(piece) && named && named.item !== line.piece.answer.match?.item && (back || named.confidence >= SURE);
      if (qty === null && !other) return false;
      // "Make that QO130": the count stays and the item goes.
      if (other && back) {
        const kept = qty === null ? line.piece.reading : piece.reading;
        line.piece = { ...piece, reading: { ...kept, used: qty === null ? [] : kept.used } };
        line.changed = "They changed their mind about this one further up.";
        return true;
      }
      if (qty !== null) set(qty, `Changed from ${count(was)} to ${qty} further down.`);
      return true;
    }
  }
}
