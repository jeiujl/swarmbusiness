import type { About, Thing } from "@/lib/engine/about-lines";
import { wantsChange } from "@/lib/engine/about-words";
import { readingsOf, type Reading } from "@/lib/engine/amounts";
import { namedBy, numbered, saidOf, STUFF, wanted, wayTo } from "@/lib/engine/changes";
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

  private byName({ start, end }: Span, lines: Draft[]): Omit<Meant, "list" | "isUnsure"> | null {
    const { finder, matcher, reader } = this.tools;
    const said = reader.text.slice(start, end);
    const piece = finder.reads(atomsIn(reader, { start, end }));
    const number = /^(?:(?:the|that|those|these|my|our|all the|both) )?(\d{2,4})'?s?(?: ones?)?$/.exec(said)?.[1];
    const live = wanted(lines);
    const named = names(piece) || piece.tokens.some(({ kind }) => kind === "unknown") ? namedBy(live, piece, matcher) : [];
    const found = named.length === 0 && number ? numbered(live, number) : named;
    const isOne = number ? !/s(?: ones)?$/.test(said) : isSingular(said);
    return found.length > 0 ? { lines: found, isOneOf: isOne && found.length > 1, qty: number ? null : piece.reading.qty } : null;
  }

  /** Null when there is no such line. */
  find(thing: Thing, lines: Draft[], at: Span): Meant | null {
    const lists = this.listsFor(lines, at);
    if ("goods" in thing) {
      const found = this.byName(thing.goods, lines);
      return found && { ...found, list: lists.find((list) => list.includes(found.lines[0])) ?? lines, isUnsure: false };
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
      return found.every((line) => line !== undefined) ? { lines: found, isUnsure: !numbers && !isEven(list, Math.max(...which.nth), this.tools.reader) } : null;
    }
    if ("last" in which) return { lines: wanted(list).slice(-which.last), isUnsure: false };
    return "first" in which ? { lines: list.slice(0, which.first), isUnsure: !isEven(list, which.first, this.tools.reader) } : null;
  }
}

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
  const words = raw.slice(start, end).replace(/\s+/g, " ").trim();
  return `They wrote “${words.length > LONGEST ? `${words.slice(0, LONGEST).replace(/\s\S*$/, "")} …` : words}”.`;
}

const HALF = /^(?:half|some|a few|a couple)$/;
/** The day may have been read with the delivery, and stands behind the words. */
const BY_THEN = /^ ?(?:by|on|for|before|asap|today|tomorrow|next|this)\b[^.,;!?\n\r]{0,40}/;

/** `rows` are those of the message the sentences stand in. */
export function settleLines(lines: Draft[], sentences: About[], rows: TextRow[], tools: Tools): Settled {
  const { finder, matcher, reader } = tools;
  const { raw } = reader;
  const settled: Settled = { open: [], beside: [], exact: [] };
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
    if (loose) {
      // "QO230 - not needed" is a row of the list like any other, unless the list has them already.
      const own = inside.map(({ piece }) => piece.reading.qty).filter((qty) => qty !== null);
      if (!isThere || meant.some(({ isUnsure }) => isUnsure) || own.length > 1 || (own.length === 1 && meant.some(({ lines: some }) => some.length !== 1 || (readOf(some[0]).qty ?? 0) < own[0]))) continue;
      for (const line of inside) lines.splice(lines.indexOf(line), 1);
    }
    if (does !== "off" && does !== "rest") kept.push(...meant);
    if (does === "keep") continue;
    if (!isThere) settled.open.push(one);
    if (does === "only" || does === "rest") {
      if (isThere) narrowing.push(one);
      continue;
    }
    const all = meant.flatMap((each) => each.lines.filter(({ leftOff }) => leftOff === null).map((line) => ({ line, isSure: !each.isUnsure })));
    if (does === "unclear") {
      if (!isThere) continue;
      const { start, end } = one.around;
      const said = reader.text.slice(start, end) + (BY_THEN.exec(reader.text.slice(end, end + 60))?.[0] ?? "");
      if (loose || !wantsChange(said)) settled.beside.push(one.around);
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
    for (const { line, isSure } of all) {
      const { qty: was, unit } = readOf(line);
      const where = wayTo(one.start < startOf(reader, line));
      if (does === "swap") {
        if (!turned(line, finder.reads(atomsIn(reader, one.wants!)), matcher)) line.changed = `${words} Is this line right as it stands?`;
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
        else if (was !== reading.qty || isOtherUnit) recount(line, reading, `Changed from ${count(was)} to ${reading.qty} ${where}.`, isSure);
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
