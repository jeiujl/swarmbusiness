import { goodsNamed, type About, type GoodsIn, type Thing } from "@/lib/engine/about-lines";
import { wantsChange } from "@/lib/engine/about-words";
import { readingsOf, type Reading } from "@/lib/engine/amounts";
import { namedBy, numbered, saidOf, STUFF, wanted, wayTo } from "@/lib/engine/changes";
import type { Condition } from "@/lib/engine/conditions";
import { elsewhere, type Draft, type LineFinder } from "@/lib/engine/lines";
import type { Matcher } from "@/lib/engine/match";
import { names, type Piece } from "@/lib/engine/pieces";
import { priceIn } from "@/lib/engine/prices";
import type { TextRow } from "@/lib/engine/rows";
import type { Range } from "@/lib/engine/segments";
import type { Reader } from "@/lib/engine/tokens";
import type { Span } from "@/lib/types";

/** Does to the lines of a list what the sentences around it say of them. */

interface Tools {
  finder: LineFinder;
  matcher: Matcher;
  reader: Reader;
}

export interface Settled {
  /** Sentences about lines that are not there. */
  open: Span[];
  /** Those that ask for goods of their own when what they name is not on the list. */
  strangers: About[];
  /** Sentences that say something of a line and change nothing: "line 2 is for the shop". */
  beside: Span[];
  /** Lines that take nothing in their place. */
  exact: Draft[];
}

const startOf = ({ atoms }: Reader, { piece }: Draft) => atoms[piece.ranges[0]?.[0] ?? 0].start;

/** Atoms between two positions of the text. */
function atomsIn({ atoms }: Reader, { start, end }: Span): Range {
  let [low, high] = [0, atoms.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (atoms[middle].end <= start) low = middle + 1;
    else high = middle;
  }
  let to = low;
  while (to < atoms.length && atoms[to].start < end) to++;
  return [low, to];
}

/** A row number stands this close to the goods, as in "- item #12) QO120". */
const NUMBER_BEFORE = 6;

/** The numbers the customer gave the rows of a list, when all of them have one that goes up. */
export function numbersOf(list: Draft[], reader: Reader): number[] | null {
  const { atoms, raw } = reader;
  const own: number[] = [];
  for (const { piece } of list) {
    const first = piece.ranges[0]?.[0] ?? 0;
    let at = first;
    while (at > 0 && first - at < NUMBER_BEFORE && !/[\n\r]/.test(raw.slice(atoms[at - 1].end, atoms[at].start))) at--;
    if (/^(?:item|line|ln|pos)$/.test(atoms[at].text)) at++;
    if (atoms[at]?.text === "#") at++;
    const isCount = piece.reading.used.some(([from, to]) => at >= from && at < to);
    const number = isCount || !/^\d{1,4}$/.test(atoms[at]?.text ?? "") ? 0 : Number(atoms[at].text);
    if (number <= (own.at(-1) ?? 0)) return null;
    own.push(number);
  }
  return own.length > 1 ? own : null;
}

/** Whether counting down to a line leaves no doubt: all above it stand on rows of their own right below each other, or on the same one. */
function isEven(list: Draft[], upTo: number, reader: Reader): boolean {
  const rows = list.slice(0, upTo).map((line, i) => (i === 0 ? 1 : reader.raw.slice(startOf(reader, list[i - 1]), startOf(reader, line)).split(/[\n\r]+(?:[\s>]*[\n\r])*/).length - 1));
  return rows.every((n) => n === 1) || rows.slice(1).every((n) => n === 0);
}

interface Meant {
  lines: Draft[];
  /** The list they were counted on. */
  list: Draft[];
  /** They mean one, and several fit. */
  isOneOf: boolean;
  /** The count they name along with the goods. */
  qty: number | null;
  /** Their place on the list, or their place and their name, leave a doubt. */
  isUnsure: boolean;
  /** Called by words, and not by a place or a part number. */
  isByWords?: boolean;
}

/** "The 30 amp breaker" is one of them. "The romex" is all of it. */
function isSingular(said: string): boolean {
  const last = /([a-z']+)$/.exec(said)?.[1] ?? "";
  return last !== "" && !/[^s]s$/.test(last) && !STUFF.test(last);
}

/** Finds the lines that some words mean, for one message. */
class Pointing {
  constructor(
    private readonly rows: TextRow[],
    private readonly tools: Tools,
  ) {}

  /**
   * The lists a place may be counted on: the lines of the same message above the
   * words, those of the message they answer, and the ones below.
   */
  private listsFor(lines: Draft[], { start }: Span): Draft[][] {
    const { reader } = this.tools;
    const [from, to] = [this.rows[0]?.start ?? 0, this.rows[this.rows.length - 1]?.end ?? 0];
    const [above, older, own]: Draft[][] = [[], [], []];
    for (const line of lines) {
      const at = startOf(reader, line);
      if (at < from || at >= to) older.push(line);
      else {
        own.push(line);
        if (at < start) above.push(line);
      }
    }
    return [above, older, own].filter((list) => list.length > 0);
  }

  byName({ start, end }: Span, lines: Draft[]): Omit<Meant, "list" | "isUnsure"> | null {
    const { finder, matcher, reader } = this.tools;
    const said = reader.text.slice(start, end);
    const piece = finder.reads(atomsIn(reader, { start, end }));
    const number = /^(?:(?:the|that|those|these|my|our|all the|both) )?(\d{2,4})'?s?(?: ones?)?$/.exec(said)?.[1];
    const live = wanted(lines);
    const named = names(piece) || piece.tokens.some(({ kind }) => kind === "unknown") ? namedBy(live, piece, matcher) : [];
    const found = named.length === 0 && number ? numbered(live, number) : named;
    const isOne = number ? !/s(?: ones)?$/.test(said) : isSingular(said);
    const isByWords = number !== undefined || piece.answer.match?.comparison.hit?.how !== "exact";
    return found.length > 0 ? { lines: found, isOneOf: isOne && found.length > 1, qty: number ? null : piece.reading.qty, isByWords } : null;
  }

  /** The last line of the same kind as some goods, or the last one of all. */
  private alike(goods: Span, list: Draft[]): Draft[] {
    const { finder, reader } = this.tools;
    const kind = finder.reads(atomsIn(reader, goods)).answer.match?.item.sku.kind;
    const live = wanted(list);
    const same = kind && live.findLast(({ piece }) => piece.answer.match?.item.sku.kind === kind);
    return same ? [same] : live.slice(-1);
  }

  /** Null when there is no such line. */
  find(thing: Thing, lines: Draft[], at: Span): Meant | null {
    const lists = this.listsFor(lines, at);
    if ("goods" in thing) {
      const found = this.byName(thing.goods, lines);
      return found && { ...found, list: lists.find((list) => list.includes(found.lines[0])) ?? lines, isUnsure: false };
    }
    if ("like" in thing) {
      const [list] = lists;
      const found = list ? this.alike(thing.like, list) : [];
      return found.length > 0 ? { lines: found, list, isOneOf: false, qty: null, isUnsure: true } : null;
    }
    const { which, called } = thing;
    const named = called && this.byName(called, lines);
    for (const list of lists) {
      const found = this.placed(which, list);
      if (!found) continue;
      // "Cancel line 2 (QO230)", and the QO230 stands on line 3.
      if (named && !found.lines.some((line) => named.lines.includes(line))) return { ...named, list, isOneOf: true, isUnsure: true };
      return { ...found, list, isOneOf: false, qty: null, isUnsure: called ? !named : found.isUnsure };
    }
    return named && { ...named, list: lists[0], isUnsure: true };
  }

  private placed(which: Extract<Thing, { which: unknown }>["which"], list: Draft[]): Pick<Meant, "lines" | "isUnsure"> | null {
    if ("nth" in which) {
      const numbers = numbersOf(list, this.tools.reader);
      const found = which.nth.map((n) => (numbers?.includes(n) ? list[numbers.indexOf(n)] : list[n - 1]));
      return found.every((line) => line !== undefined) ? { lines: found, isUnsure: which.bare === true || (!numbers && !isEven(list, Math.max(...which.nth), this.tools.reader)) } : null;
    }
    const live = wanted(list);
    if ("last" in which) return live.length > 0 ? { lines: live.slice(-which.last), isUnsure: which.implied === true || (which.both === true && live.length > which.last) } : null;
    if ("all" in which) return live.length > 0 ? { lines: live, isUnsure: false } : null;
    return { lines: list.slice(0, which.first), isUnsure: !isEven(list, which.first, this.tools.reader) };
  }
}

/** Whether some lines have all the goods that a sentence names. */
export const isAboutThese = ({ things }: About, lines: Draft[], tools: Tools): boolean =>
  things.every((thing) => ("goods" in thing ? new Pointing([], tools).byName(thing.goods, lines) !== null : "like" in thing && lines.length > 0));

const count = (qty: number | null) => (qty === null ? "no count" : String(qty));
const readOf = ({ shared, piece }: Draft): Reading => shared ?? piece.reading;

/** Gives a line the count they name for it in another sentence. */
function recount(line: Draft, { qty, unit }: Pick<Reading, "qty" | "unit">, words: string, isSure: boolean) {
  line.piece = { ...line.piece, rival: null, reading: { ...line.piece.reading, qty, unit: unit ?? readOf(line).unit, vague: null, how: null } };
  line.shared = null;
  line.changed = words;
  if (isSure) line.told = true;
}

/** Sure enough of an item to put it in the place of another. */
const SURE = 70;

/** "Make line 2 a QO240", "line 3 should be the 40 amp": puts another item on a line. Answers false when it is none we know. */
function turned(line: Draft, { ask, answer, tokens }: Piece, matcher: Matcher): boolean {
  const was = line.piece.answer.match?.item;
  const version = was && ask.parts.length === 0 ? matcher.turned(ask, was) : null;
  const now = version ?? ((answer.match?.confidence ?? 0) >= SURE ? { ask, answer } : null);
  const item = now?.answer.match?.item;
  if (!now || !item) return false;
  if (item !== was) line.changed = `Changed from ${was?.sku.mpn ?? "what they wrote"} to ${item.sku.mpn} in another sentence.`;
  line.piece = { ...line.piece, ask: now.ask, answer: now.answer, tokens };
  return true;
}

/** Longer than this nobody reads it beside a line. */
const LONGEST = 160;
function quoted(raw: string, { start, end }: Span): string {
  const words = raw.slice(start, end).replace(/\s+/g, " ").replace(/[\s.,;:]+$/, "").trimStart();
  return `They wrote “${words.length > LONGEST ? `${words.slice(0, LONGEST).replace(/\s\S*$/, "")} …` : words}”.`;
}

/** Goes on to other goods: "if you have them, and 4 QO230". "If you're out, 10 HOM120" does not. */
const GOES_ON = /(?:[,;&+]|\b(?:and|plus|also|then))\s*$/;
const OR_THIS = /\b(?:out|not|don'?t|doesn'?t|can'?t|otherwise|instead|else)\b/;

/**
 * Puts what some goods hang on beside their lines: "only if you have them", "don't
 * pull it until I call". Answers with what is about none of them, but about the order.
 */
export function hangUp(lines: Draft[], conditions: Condition[], goodsIn: GoodsIn, tools: Tools): Condition[] {
  const { reader } = tools;
  const at = (line: Draft) => startOf(reader, line);
  const live = wanted(lines);
  const pointing = new Pointing([], tools);
  return conditions.filter(({ start, end, around, onStock, points }) => {
    const here = live.filter((line) => at(line) >= around.start && at(line) < around.end).sort((a, b) => at(a) - at(b));
    const before = here.findLast((line) => at(line) < start);
    const next = here.find((line) => at(line) >= start);
    // A long row and the next one may pass for one sentence.
    const inside = next && !/[\n\r]/.test(reader.raw.slice(start, at(next))) ? next : undefined;
    const between = next && reader.text.slice(start, at(next));
    const isApart = between !== undefined && (!inside || (before !== undefined && GOES_ON.test(between) && !OR_THIS.test(between)));
    const about = new Set([before, isApart ? undefined : inside].filter((line) => line !== undefined));
    if (about.size === 0) {
      const named = goodsNamed(reader.text, around, goodsIn).flatMap((goods) => pointing.byName(goods, live)?.lines ?? []);
      // "10 QO120. Only if you have them in stock."
      const last = named.length === 0 && points ? live.findLast((line) => at(line) < around.start && !/[\n\r]/.test(reader.raw.slice(at(line), around.start))) : undefined;
      for (const line of last ? [last] : named) about.add(line);
    }
    const span = { start, end: isApart ? start + between.replace(/[\s,;&+]*(?:\b(?:and|plus|also|then))?\s*$/, "").length : end };
    for (const line of about) {
      line.hangs = { words: quoted(reader.raw, span), onStock };
      saidOf(line, span);
    }
    return about.size === 0;
  });
}

const HALF = /^(?:half|some|a few|a couple)$/;
/** The day may have been read with the delivery, and stands behind the words. */
const BY_THEN = /^ ?(?:by|on|for|before|asap|today|tomorrow|next|this)\b[^.,;!?\n\r]{0,40}/;

/** `rows` are those of the message the sentences stand in. */
export function settleLines(lines: Draft[], sentences: About[], rows: TextRow[], tools: Tools): Settled {
  const { finder, matcher, reader } = tools;
  const { raw } = reader;
  const settled: Settled = { open: [], strangers: [], beside: [], exact: [] };
  const pointing = new Pointing(rows, tools);
  const numberIn = (span: Span) => readingsOf(reader, reader.tokens(...atomsIn(reader, span))).find(({ qty }) => qty !== null) ?? null;
  const strike = (line: Draft, { start, end }: Span) => {
    line.leftOff = { start, end, text: raw.slice(start, end), how: "taken-back" };
  };
  /** What they keep, and the words that give up everything else. */
  const kept: Meant[] = [];
  const narrowing: Span[] = [];

  for (const one of sentences) {
    const { does, things, loose } = one;
    const inside = lines.filter((line) => startOf(reader, line) >= one.start && startOf(reader, line) < one.end);
    const others = inside.length > 0 ? lines.filter((line) => !inside.includes(line)) : lines;
    const found = things.map((thing) => pointing.find(thing, others, one));
    const meant = found.filter((each) => each !== null);
    const isThere = meant.length === found.length;
    if (one.ifListed && !isThere) {
      settled.strangers.push(one);
      continue;
    }
    if (loose) {
      // "QO230 - not needed" is a row of the list like any other, unless the list has them already.
      const own = inside.map(({ piece }) => piece.reading.qty).filter((qty) => qty !== null);
      if (!isThere || meant.some(({ isUnsure }) => isUnsure) || own.length > 1 || (own.length === 1 && meant.some(({ lines: some }) => some.length !== 1 || (readOf(some[0]).qty ?? 0) < own[0]))) continue;
      for (const line of inside) lines.splice(lines.indexOf(line), 1);
      // "Only need 2 belts now", with 10 of them on the list, speaks of the belts and not of all the others.
      const [now] = own;
      const line = meant[0].lines[0];
      const { qty: was } = readOf(line);
      if (does === "only" && meant.length === 1 && now !== undefined && now !== was) {
        recount(line, { qty: now, unit: null }, `Changed from ${count(was)} to ${now} ${wayTo(one.start < startOf(reader, line))}.`, false);
        saidOf(line, one);
        continue;
      }
    }
    if (does !== "off" && does !== "rest") kept.push(...meant);
    if (does === "keep") continue;
    if (!isThere) settled.open.push(one);
    if (does === "only" || does === "rest") {
      if (isThere) narrowing.push(one);
      continue;
    }
    // What they call by a name is worth a look, and what they call by its place is not.
    const all = meant.flatMap((each) => each.lines.filter(({ leftOff }) => leftOff === null).map((line) => ({ line, isSure: !each.isUnsure && !each.isByWords, isOneOf: each.isOneOf })));
    if (does === "unclear") {
      if (!isThere) continue;
      const { start, end } = one.around;
      const when = BY_THEN.exec(reader.text.slice(end, end + 60))?.[0] ?? "";
      if (loose || !wantsChange(reader.text.slice(start, end) + when)) settled.beside.push({ start, end: end + when.length });
      else {
        for (const { line } of all) {
          line.changed ??= `${quoted(raw, one.around)} Is this line right as it stands?`;
          saidOf(line, one.around);
        }
      }
      continue;
    }
    const words = quoted(raw, one);
    if (does === "off") {
      const some = one.some && (HALF.test(reader.text.slice(one.some.start, one.some.end)) ? null : numberIn(one.some)?.qty);
      for (const { lines: every, isOneOf, qty } of meant) {
        const live = every.filter(({ leftOff }) => leftOff === null);
        if (live.length === 0) continue;
        const [last, was] = [live[live.length - 1], readOf(live[0]).qty];
        const isPart = one.some !== null || (live.length === 1 && qty !== null && was !== null && qty < was);
        if (!isOneOf && !isPart) {
          for (const line of live) strike(line, one);
          continue;
        }
        saidOf(last, one);
        if (isOneOf) last.changed = `${words} Do they mean this one?`;
        else if (one.some && live.length === 1 && some && was !== null && some < was) recount(last, { qty: was - some, unit: null }, `They took ${some} of the ${was} back in another sentence.`, false);
        else last.changed = `${words} How many do they want?`;
      }
      continue;
    }
    for (const { line } of all) saidOf(line, one);
    if (does === "exact") {
      settled.exact.push(...all.map(({ line }) => line));
      continue;
    }
    for (const { line, isSure, isOneOf } of all) {
      const { qty: was, unit } = readOf(line);
      const where = wayTo(one.start < startOf(reader, line));
      if (isOneOf) line.changed = `${words} Do they mean this one?`;
      else if (does === "swap") {
        const other = finder.reads(atomsIn(reader, one.wants!));
        if (!turned(line, other, matcher)) line.changed = `${words} Is this line right as it stands?`;
        // "Swap the QO250s for 4 QO260."
        else if (other.reading.qty !== null && other.reading.qty !== was) recount(line, other.reading, `${line.changed ?? words} They want ${other.reading.qty} now, and not ${count(was)}.`, false);
      } else if (does === "price") {
        const price = priceIn(reader.atoms, ...atomsIn(reader, one.wants!));
        if (price) line.piece = { ...line.piece, price: elsewhere(price) };
        if (!isSure || !price) line.changed ??= `${words} Is this the line they mean?`;
      } else if (does === "double" || does === "halve") {
        const now = was === null ? null : does === "double" ? was * 2 : Math.ceil(was / 2);
        if (now === null) line.changed ??= `${words} How many do they want?`;
        else recount(line, { qty: now, unit: null }, does === "double" ? `Doubled from ${was} ${where}.` : `Cut from ${was} to ${now} ${where}.`, isSure);
      } else {
        const reading = numberIn(one.wants!);
        const isOtherUnit = reading !== null && reading.unit !== null && reading.unit !== "EA" && reading.unit !== unit;
        // "Add 2 boxes to line 3", which was counted by the piece.
        if (!reading || (does === "more" && isOtherUnit && was !== null)) line.changed ??= `${words} How many do they want?`;
        else if (does === "more") recount(line, { qty: (was ?? 0) + reading.qty!, unit: null }, `${reading.qty} more were added ${where}, on top of ${count(was)}.`, isSure);
        else if (was === null) recount(line, reading, `They ask for ${reading.qty} in another sentence.`, isSure);
        else if (was !== reading.qty || isOtherUnit) recount(line, reading, `Changed from ${was} to ${reading.qty} ${where}.`, isSure);
      }
    }
  }

  if (narrowing.length > 0) {
    const stays = new Set(kept.flatMap((each) => each.lines));
    // "Cancel the rest", and nothing says of what.
    if (stays.size === 0) settled.open.push(...narrowing);
    else {
      // "Go ahead with lines 1 and 3. Cancel the rest." is one thing they say.
      const [first, last] = [narrowing[0], narrowing[narrowing.length - 1]];
      const whole = last.start - first.end < LONGEST / 4 ? { start: first.start, end: last.end } : first;
      for (const list of new Set(kept.map((each) => each.list))) for (const line of list) if (!stays.has(line) && line.leftOff === null) strike(line, whole);
    }
  }
  return settled;
}
