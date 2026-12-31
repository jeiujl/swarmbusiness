import type { Matcher } from "@/lib/engine/match";
import { names, type Piece } from "@/lib/engine/pieces";
import { calledOff, LOWERS, takenBack, type TakenBack, type Which } from "@/lib/engine/taking-back";
import type { LeftOff, Span } from "@/lib/types";

/** Second thoughts: "make that 12", "scratch the 30 amp", "double the wire", "2 more of the straps". */

export type Cue =
  /** The count or the item is something else now. */
  | "set"
  | "more"
  | "double"
  | "halve"
  | "remove"
  /** Nothing they asked for is wanted any more. */
  | "cancel"
  /** They call off another order, or a message from before. */
  | "other"
  /** They would take something back, but with an if or a question. That is for a person. */
  | "aside"
  /** "Cancel the rest", with what stays named before it. */
  | "rest";

/** Only "the", "that" and the like make a verb of "switch" or "double". */
const ONE = "(?:the|that|this|those|these|them|it|my|all|both|el|la|los|las)";
/** "12 not 10", "6 of the BR115 not 4". */
const NOT_THAT = String.raw`\b\d{1,5} (?:[a-z0-9/-]{1,14} ){0,4}(?:not|instead of|rather than) \d{1,5}\b`;
/** "But only 2 of the 60s this time." */
const ONLY_SOME = String.raw`\b(?:only|just) (?:(?:need|want|take|send|do|get) )?(?:\d{1,4}|half|one|two|three|four|five|six|ten) of (?:the|those|these|them)\b`;
const SET = new RegExp(
  String.raw`\b(?:${LOWERS}|(?:make|change|bump|(?<!\b(?!and |please |then |so |to |you |just |can |we |i )[a-z0-9/-]{1,16} )switch) (?:${ONE}|line|item)\b|actually|correction|(?:no|oh|oops|sorry|wait)[ ,]{0,2}(?:wait|sorry|make|i mean|i meant)|i meant?|should(?:'ve| have)? be(?:en)?|let's (?:do|go with|make|say)|better (?:make|do|get)|call it \d|instead|on second thought|mejor|que sean)\b|^\W{0,3}(?:edit|update|updated|change|revised|revision|cambio|correccion) ?:|${NOT_THAT}|${ONLY_SOME}`,
);
const MORE = /\b(?:\d{1,5}|couple|few|one|two|three|four|five|six|dozen) (?:\w{1,12} )?(?:more|mas)\b/;
const DOUBLE = new RegExp(String.raw`\b(?:double|twice)(?: up)?(?: on)? (?:${ONE}|everything)\b`);
const HALVE = /\b(?:half (?:as many|of the|the (?!size))|halve)\b/;

/** "The BR120 should be 12": the goods in front of it are what changes. */
export const SAYS_SHOULD = /^should\b/;

/** Where a second thought starts inside a row: "12 QO120 make that 15". */
export const CUE_START = /^(?:make (?:that|it)|actually|scratch that|(?:no|oh|oops)[ ,]{1,2}(?:wait|make|sorry)|wait[ ,]|correction|i meant?|should(?:'ve| have)? be(?:en)?|better make|mejor que sean)\b/;

const CALLED: Record<"this" | "other" | "open", Cue> = { this: "cancel", other: "other", open: "aside" };

/**
 * What some words of a text do to the lines read before them. `about` tells
 * whether the words that a verb of taking back stands for are goods at all.
 */
export function cueIn(text: string, start = 0, end = text.length, about: (back: TakenBack) => boolean = () => true): Cue | null {
  const off = calledOff(text, start, end);
  if (off) return CALLED[off.of];
  const back = takenBack(text, start, end);
  if (back?.rest) return "rest";
  if (back && (back.which !== null || about(back))) return back.open ? "aside" : "remove";
  const said = text.slice(start, end);
  if (DOUBLE.test(said)) return "double";
  if (HALVE.test(said)) return "halve";
  if (SET.test(said)) return "set";
  return MORE.test(said) ? "more" : null;
}

/** What is taken back, and in which words. */
export interface Taken {
  /** Null when they name the goods. */
  which: Which | null;
  /** Nothing says which line but "that" or "it". */
  bare: boolean;
  /** They mean one thing of several that fit: "the 30 amp breaker". */
  single: boolean;
  /** Some of a line, and not all of it: "2 of the QO120". */
  some: boolean;
  /** A whole order called off above its list, with the list to go as well. */
  ahead: boolean;
  /** They only say that they have them. */
  has?: boolean;
  /** "Scratch the 230", and nothing but a number to go by. */
  number?: string;
  said: Omit<LeftOff, "how">;
}

/** Words for a stuff and not for a piece: "the romex" is all of it. */
export const STUFF = /^(?:romex|wire|cable|thhn|emt|pvc|imc|rmc|conduit|pipe|tubing|tape|strut|mc|bx|flex|solder|copper|stuff|insulation|line ?set|lumber|hardware|refrigerant)$/;
const JUST_A_NUMBER = /^\W*(?:the|that|those|these|my) (\d{2,4})('?s)?(?: ones?)?(?: (?:off|out))?\W*$/;
const SOME = /^\W*(\d{1,4}|one|two|three|four|five|six|half|a couple|some) of (?:the|those|these|them|my)\b/;

/**
 * What some words take back, and how they say it. `led` is what the words before
 * them took back, for the end of "scratch the QO230 and the HOM250".
 */
export function takenIn(raw: string, text: string, start: number, end: number, cue: Cue, led: Taken | null): Taken | null {
  const said = (from: number, to: number) => ({ start: from, end: to, text: raw.slice(from, to) });
  const plain = { which: null, bare: false, some: false, ahead: false };
  if (cue === "cancel") {
    const off = calledOff(text, start, end)!;
    return { ...plain, single: false, ahead: off.ahead, said: said(off.start, off.end) };
  }
  if (cue !== "remove") return null;
  const back = takenBack(text, start, end);
  const object = back ? text.slice(back.object, back.end) : text.slice(start, end);
  const last = /([a-z']+)\W*$/.exec(object.replace(/ (?:for|on|from|off|this|please|too|either|after|any ?more)\b.*$/, ""))?.[1] ?? "";
  const number = JUST_A_NUMBER.exec(object);
  const single = number ? !number[2] : last !== "" && !/[^s]s$/.test(last) && !STUFF.test(last);
  if (!back) return { ...plain, single, said: said(led?.said.start ?? start, end) };
  return { ...plain, which: back.which, bare: back.bare, some: SOME.test(object), single, has: back.has, number: number?.[1], said: said(back.start, back.end) };
}

export interface Change {
  cue: Cue;
  /** The words of it, read like any other line: the count, and what it is about. */
  piece: Piece;
  /** It says "that" or "it", which is the line just before. */
  back: boolean;
  /** "Double everything": it is about the whole list. */
  all: boolean;
  /** Of a change that takes something back. */
  taken: Taken | null;
  /** The words of it as they stand in the text. */
  said?: Taken["said"];
  /** It speaks of an order from before: "on the order I called in this morning". */
  unseen?: boolean;
  /** "No QO230 today": all is well when no line has it. */
  denies?: boolean;
}

/** What a change needs to know of a line, and may alter. */
export interface Changeable {
  piece: Piece;
  /** What changed, for the person checking: "Changed from 10 to 12 further down." */
  changed: string | null;
  /** Their words that take it off again. */
  leftOff: LeftOff | null;
  /** Where else they speak of it: a new count, a price, no substitutes. */
  said?: Span[];
}

/** Nobody says more than this about one line, and a page of "no subs please" says it once. */
const MOST_SAID = 8;

/** Keeps where they speak of a line, once for each sentence. */
export function saidOf(line: Pick<Changeable, "said">, { start, end }: Span): void {
  const said = line.said ?? [];
  if (said.length < MOST_SAID && !said.some((one) => one.start === start)) line.said = [...said, { start, end }];
}

/** Which way to look from a line to what changed it. */
export const wayTo = (isAbove: boolean): string => (isAbove ? "further up" : "further down");

/** Lines they still want. A struck one is not what "that" and "the last one" mean. */
export const wanted = <Line extends Changeable>(lines: Line[]): Line[] => lines.filter(({ leftOff }) => leftOff === null);

const SURE_OF_IT = 90;
/** The lines some words name: the item itself, or everything they fit. */
export function namedBy<Line extends Changeable>(lines: Line[], { ask, answer, tokens, reading }: Piece, matcher: Matcher): Line[] {
  const itemOf = (line: Line) => line.piece.answer.match?.item ?? null;
  const { match } = answer;
  if (match && (ask.parts.length > 0 || match.confidence >= SURE_OF_IT)) {
    const same = lines.filter((line) => itemOf(line) === match.item);
    const counted = same.filter((line) => line.piece.reading.qty === reading.qty);
    if (same.length > 0) return counted.length > 0 ? counted : same;
  }
  const own = { ...ask, words: ask.words.filter(({ lent }) => !lent) };
  const picked = matcher.named(own, lines.map(itemOf));
  if (picked.length > 0) return lines.filter((_, i) => picked.includes(i));
  // Goods we do not carry go by the word they used for them.
  const strange = tokens.filter(({ kind }) => kind === "unknown" || kind === "part" || kind === "code").map(({ value }) => value);
  return lines.filter((line) => !itemOf(line) && line.piece.tokens.some(({ value }) => value.length > 2 && strange.includes(value)));
}

/** The lines a bare number may mean: the end of a part number, a figure they wrote, or how many. */
export function numbered<Line extends Changeable>(lines: Line[], number: string): Line[] {
  const has = (value: string) => new Set<string>(value.match(/\d{1,6}/g)).has(number);
  return lines.filter(({ piece }) => has(piece.answer.match?.item.sku.mpn ?? "") || piece.tokens.some(({ value }) => has(value)) || piece.reading.qty === Number(number));
}

/** Strikes out what they take back. Answers false when that is none of these lines. */
function takeBack<Line extends Changeable>(lines: Line[], { piece, taken }: Change, matcher: Matcher): boolean {
  const { which, said, single, some } = taken!;
  const live = wanted(lines);
  const strike = (struck: Line[]) => {
    for (const line of struck) line.leftOff = { ...said, how: "taken-back" };
    return struck.length > 0;
  };
  if (which && "last" in which) return strike(live.slice(-which.last));
  if (which && "first" in which) return strike(lines.slice(0, which.first).filter((line) => live.includes(line)));
  if (which && "nth" in which) return strike(lines.filter((line, i) => which.nth.includes(i + 1) && live.includes(line)));
  if (which && !which.but) return strike(live);
  const { number } = taken!;
  if (!names(piece) && !some && !number && !piece.tokens.some(({ kind }) => kind === "unknown")) return false;
  // "Take 2 of them off" is about the line right before it.
  const told = some && !names(piece) ? live.slice(-1) : namedBy(live, piece, matcher);
  const named = told.length === 0 && number ? numbered(live, number) : told;
  if (named.length === 0) return false;
  if (which) return strike(live.filter((line) => !named.includes(line)));
  const { qty } = piece.reading;
  const [line] = named;
  const was = line.piece.reading.qty;
  if (some && named.length === 1 && (qty === null || (was !== null && qty < was))) {
    line.changed = qty === null || was === null ? `They wrote “${said.text}”. How many do they want?` : `They took ${qty} of the ${was} back in another sentence.`;
    saidOf(line, said);
    if (qty !== null && was !== null) line.piece = { ...line.piece, reading: { ...line.piece.reading, qty: was - qty, how: null } };
    return true;
  }
  if (single && named.length > 1) {
    const last = named[named.length - 1];
    last.changed = `They wrote “${said.text}”. Do they mean this one?`;
    saidOf(last, said);
    return true;
  }
  return strike(named);
}

/** "Scratch the QO230 and the HOM250" is one thing they say, and each of the lines it takes off shows all of it. */
export function inFull(lines: Changeable[]): void {
  const whole = new Map<number, LeftOff>();
  for (const { leftOff } of lines) {
    if (leftOff && leftOff.end > (whole.get(leftOff.start)?.end ?? 0)) whole.set(leftOff.start, leftOff);
  }
  for (const line of lines) if (line.leftOff) line.leftOff = whole.get(line.leftOff.start)!;
}

/** The line a change is about. */
export function targetOf<Line extends Changeable>(all: Line[], { piece, back }: Pick<Change, "piece" | "back">, matcher: Matcher): Line | null {
  const lines = wanted(all);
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
export function applyChange<Line extends Changeable>(every: Line[], change: Change, matcher: Matcher): boolean {
  const { cue, piece, back, said } = change;
  if (cue === "remove") return takeBack(every, change, matcher);
  const lines = wanted(every);
  if (cue === "cancel") {
    for (const line of lines) line.leftOff = { ...change.taken!.said, how: "cancelled" };
    return lines.length > 0;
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
    if (said) saidOf(turned.line, said);
    return true;
  }
  const line = targetOf(lines, change, matcher);
  if (!line) return false;
  const was = line.piece.reading.qty;
  const where = wayTo((piece.ranges[0]?.[0] ?? Infinity) < (line.piece.ranges[0]?.[0] ?? 0));
  const set = (now: number, words: string) => {
    line.changed = words;
    if (said) saidOf(line, said);
    line.piece = { ...line.piece, reading: { ...line.piece.reading, qty: now, unit: unit ?? line.piece.reading.unit, vague: null, how: null } };
  };
  switch (cue) {
    case "double":
      if (was !== null) set(was * 2, `Doubled from ${was} ${where}.`);
      return true;
    case "halve":
      if (was !== null) set(Math.ceil(was / 2), `Cut from ${was} to ${Math.ceil(was / 2)} ${where}.`);
      return true;
    case "more":
      if (qty === null || !(names(piece) || back)) return false;
      set((was ?? 0) + qty, `${qty} more were added ${where}, on top of ${count(was)}.`);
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
        if (said) saidOf(line, said);
        return true;
      }
      if (qty !== null) set(qty, `Changed from ${count(was)} to ${qty} ${where}.`);
      return true;
    }
  }
}
