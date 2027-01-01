import type { Reader, Token } from "@/lib/engine/tokens";
import { SUPPLIES } from "@/lib/engine/figures";
import { listed, pricedAt } from "@/lib/engine/price-breaks";
import { APART, NEW_ROW, SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { isPartNumber, tells } from "@/lib/engine/traits";
import { isMeasure, ouncesIn, printedUnit, TIMES, unitOf, unitWord, type Unit } from "@/lib/engine/units";
import { isNotForSale, isNumbered, singular } from "@/lib/engine/words";

/**
 * How many. One row can often be read more than one way: "12 thhn black 500" is
 * not twelve of anything. So every reading is listed with how likely its form
 * is, and the one that leaves the best item behind wins.
 */

export interface Reading {
  /** Null when no quantity is given. */
  qty: number | null;
  unit: Unit | null;
  /** 0 to 100, going by the form alone. */
  prior: number;
  /** Atoms the quantity was read from. */
  used: [from: number, to: number][];
  /** Atoms that count something else, such as floors, and are no part of the item. */
  aside: [from: number, to: number][];
  /** "2 each": holds for the other items in the sentence too. */
  each: boolean;
  /** "3 floors of 12", when it had to be worked out. */
  how: string | null;
  /** The words, when they leave room for doubt: "a few", "10-12". */
  vague: string | null;
  /** How many they say are in one pack: "2 boxes of 10". */
  inEach: number | null;
  /** Fluid ounces in each of them: "2 five gallon buckets". */
  holds?: number;
  /** Words that took another count back: "12 not 10". */
  denied: string | null;
  /** The figure is a part number of ours as well, such as 2023. */
  coded: boolean;
  /** What to ask about the count, when the words can be read two ways. */
  ask?: string;
  /** "(10-pack)" and no count: one of them so far, until a count comes on another row. */
  packed?: boolean;
  /** "So 20 total": a count for all of them, with what they wrote for one of them, or 0. Nothing multiplies it. */
  whole?: number;
  /** "Par 4, have 4": the words that say there is enough of it. */
  enough?: [from: number, to: number];
}

const QUANTITY_WORDS = new Set(["qty", "quantity", "cant", "cantidad", "count", "total"]);
const EACH = new Set(["each", "ea", "apiece", "cada"]);
/** Things a building or a job has several of, so "12 per floor" can be multiplied. */
export const GROUPS = new Set(
  `floor floors story stories level levels unit units apartment apartments apt apts room rooms building buildings house houses home homes
  site sites store stores location locations job jobs truck trucks van vans suite suites office offices classroom classrooms kitchen
  kitchens bath baths bathroom bathrooms rtu rtus rooftop rooftops system systems condenser condensers door doors bay bays rack racks
  machine machines crew crews panel panels tech techs guys man men week weeks month months piso pisos
  bldg bldgs unidad unidades casa casas apartamento apartamentos cuarto cuartos edificio edificios`.split(/\s+/),
);

/** Words that may stand between the number and the things: "3 identical drive panels". */
const BETWEEN = 3;
const PER = new Set(["each", "every", "per", "cada", "por"]);

/** The things counted at a token, "3 identical panels": where the word for them stands, or -1. */
export function groupAt(tokens: Token[], k: number): number {
  if (!tokens[k] || !isCount(tokens[k]) || tokens[k].n < 2) return -1;
  for (let i = k + 1; i <= k + BETWEEN && tokens[i]; i++) {
    if (GROUPS.has(tokens[i].value)) return i;
    if (!/^(?:word|unknown|chat)$/.test(tokens[i].kind) || PER.has(tokens[i].value)) return -1;
  }
  return -1;
}

/** Between a count and what it counts. */
const LINKS = new Set(["of", "the", "more", "other", "full", "whole", "business", "working", "different", "separate"]);
/** One pair of these is one tool. */
const PAIRED = new Set(["plier", "stripper", "cutter", "snip", "glove", "glasses", "shear", "scissors", "klein", "linemen", "lineman", "dike", "crimper", "guantes", "lentes"]);
const WHOSE = new Set(["my", "your", "our", "their", "his", "her", "mi", "su", "tu"]);
const WHEN = new Set(["at", "by", "before", "after", "until", "till", "since"]);
/** "Ground floor", "north gate": the place has its name, and needs no number behind it. */
const WHICH_ONE = /^(?:first|second|third|fourth|fifth|sixth|st|nd|rd|th|main|ground|top|upper|lower|basement|north|south|east|west|front|back|rear|left|right|other|last|next|same|loading)$/;
/** "Up to 15", "max 20", "no more than 10": a limit, and not yet a count. */
const AT_MOST = /(?:^| )(?:up to|(?:no|not) more than|at (?:the )?most|max(?:imum)?(?: of)?(?: is)?|limit(?: of)?|as many as) $/;
const MOST_BEHIND = /^(?:max|maximum|tops|at most|or less|or fewer|or as many)\b/;
/** What they keep of a thing, and what they have of it. */
const KEPT = /^(?:par|max|maximum|min|minimum)$/;
const ON_HAND = /\b(?:have|has|got|on hand|o\/?h|left|down to|only|on the (?:shelf|truck|van)|in stock|there'?s|there are)\b/;
/** In front of these, a "one" at the end counts: "from a 90 percent furnace, need one". */
const WANTING = new Set(["need", "needs", "want", "wants", "get", "gets", "send", "take", "give", "me", "us", "order", "grab", "just", "only", "qty", "quantity", "x"]);
/** Between two counts, these take the first one back: "10, no wait, 12". */
const SORRY = new Set(["sorry", "wait", "oops", "whoops", "actually", "rather", "correction", "scratch", "mean", "meant", "er", "perdon"]);
/** "2 C batteries", "4 C clamps", "10 M gloves" and "3 M tape" go by the letter. */
const LETTERED = /^(?:batter(?:y|ies)|cells?|clamps?|channels?|taps?|wires?|hooks?|gloves?|shirts?|vests?|tapes?|size|style|type)$/;
/** What a box usually holds: "BX 24" may be twenty-four boxes, or one of twenty-four. */
const PACKED = new Set([10, 12, 20, 24, 25, 50, 100, 144, 200, 250, 500, 1000]);
/** From here on, a C or an M beside the count is what the price is for. */
export const PRICED_BY = 100;
/** Nobody splits one thing among more places than this in one breath. */
const MOST_PORTIONS = 8;
const SENT_TO = /^(?:for|to|para)$/;
/** Somebody or some place that gets goods, besides the counted ones: "the shop gets 4". */
const TAKER = /^(?:shop|yard|warehouse|guys|crew|office|garage|kitchen|north|south|east|west)$/;
/** What freight comes on. How many that is, only they know. */
const FREIGHT = /^(?:pallets?|plts?|skids?|crates?|truckloads?|drums?|bundles?|totes?|trays?|barrels?|kegs?|lifts?|sleeves?)$/;
/** The same words in the name of a thing: "2 pallet jacks", "tray cable". */
const NO_LOAD = /^(?:jacks?|racks?|steers?|trucks?|wraps?|ties?|cables?|stations?|gates?|loaders?)$/;
/** Letters looked at before and after a row, to see how the rows beside it open. */
const LOOK_AROUND = 160;
/** A run of dots or dashes that leads the eye across to the count. */
export const isLeader = (sign: string) => /^([._=~-])\1+$/.test(sign);

/** "4 floors with 12 QO120", "7 classrooms get 2". */
export const GIVES = /^(?:with|w|gets?|needs?|takes?|has|have|con|llevan?|necesitan?)$/;
const NEED = /^(?:need|needs|want|wants)$/;

/** "Send one", "need one", "get me one". */
const ASKS_FOR = /^(?:send|need|get|me|us|want|take|grab|order|bring|give|quote)$/;
const isMark = (token: Token) => token.kind === "sign" || token.kind === "chat" || token.kind === "skip";
/** A part number, a maker or a measure is goods, whatever else the word may mean: "2 Gates A48". */
const isGoods = (token: Token | undefined) => token !== undefined && (token.kind === "part" || token.kind === "code" || token.kind === "brand" || token.kind === "fact");
/** "Scribbled 2 fuses": a word we do not know in front of a count. A short one may be half of a part number. */
const isAside = (token: Token) => token.kind === "unknown" && token.value.length > 4 && !/\d/.test(token.value);
const isBare = (token: Token) => token.kind === "number" && !Number.isNaN(token.n);
const isCount = (token: Token) => isBare(token) && Number.isInteger(token.n) && token.n > 0 && token.n < 200_000;
/** Units that stand behind their number: "2 gal" is said, and "gal 2" is a size and a count. */
const isBehind = (unit: Unit | null) => isMeasure(unit) || ouncesIn(unit) !== null;
const isSupplyFigure = (n: number) => SUPPLIES.has(n);
export const isSupply = ({ n, spoken }: Token) => !spoken && isSupplyFigure(n);

const reading = (prior: number, qty: number | null, unit: Unit | null, used: [number, number][], more: Partial<Reading> = {}): Reading => ({
  qty, unit, prior, used, aside: [], each: false, how: null, vague: null, inEach: null, denied: null, coded: false, ...more,
});

export const NO_QUANTITY: Reading = reading(30, null, null, []);
/** At this and below a number counts nothing anybody sells. */
const NEVER = 8;
/** A bare number in the middle of the words. */
const INSIDE = 22;
/** People ask for 125 or 250 of things, whatever part goes by that number. */
const ROUND = 25;
/** From here on a count is plain enough to leave no other. */
const COUNTED = 78;

/** "dozen" and "hundred" after a number multiply it. */
function multiplied(tokens: Token[], k: number, n: number, unit: Unit | null): { qty: number; unit: Unit | null; next: number } {
  let qty = n;
  let last = unit;
  let next = k + 1;
  if (unit && !isMeasure(unit) && tokens[next]?.unit === unit && tokens[next].kind !== "number") next++;
  while (last && TIMES[last]) {
    qty *= TIMES[last]!;
    last = null;
    if (tokens[next]?.value === "of") next++;
    if (tokens[next]?.unit && tokens[next].kind !== "number") last = tokens[next++].unit;
  }
  if (last === "PR" && tokens.some(({ value }) => PAIRED.has(singular(value)))) last = null;
  return { qty, unit: last, next };
}

class Counter {
  /** Tokens before the first and after the last that say something about the item. */
  private readonly first: number;
  private readonly last: number;
  /** The first part number, or the first thing with a colon behind it. */
  private readonly firstNamed: number;
  /** After this one there are only counts and small talk. */
  private readonly lastWord: number;
  /** The unit of "each unit" and "per unit", and where that is said last. */
  private readonly sharers = new Map<string, number>();

  constructor(
    private readonly tokens: Token[],
    private readonly atoms: Atom[],
    private readonly raw: string,
  ) {
    const first = tokens.findIndex((token) => !isMark(token) && token.kind !== "unit" && !isAside(token));
    this.first = first < 0 ? tokens.length : first;
    this.last = tokens.findLastIndex((token) => !isMark(token) && token.kind !== "unit");
    const named = tokens.findIndex(({ kind, value }) => kind === "part" || value === ":");
    this.firstNamed = named < 0 ? tokens.length : named;
    this.lastWord = tokens.findLastIndex((token) => !isMark(token) && !isCount(token));
    tokens.forEach(({ value }, k) => {
      if (/^(?:each|every|per|cada)$/.test(value)) this.sharers.set(singular(this.value(k + 1)), k);
    });
  }

  private value(k: number): string {
    return this.tokens[k]?.value ?? "";
  }

  private isCapital = ({ at }: Token): boolean => /[A-Z]/.test(this.raw[this.atoms[at].start]);

  /** Nothing but marks and small words before it. */
  private leads(k: number): boolean {
    return k <= this.first && this.tokens.slice(0, k).every((t) => isMark(t) || t.kind === "unit" || isAside(t));
  }

  /** "I'm in the mechanical room and what I need is, let's see, two taco 007s": only small talk since the need. */
  private followsNeed(k: number): boolean {
    let at = k - 1;
    while (at >= 0 && isMark(this.tokens[at]) && !NEED.test(this.value(at))) at--;
    return at >= 0 && at < k - 1 && isMark(this.tokens[at]);
  }

  /** "1 for truck 2, 25 for truck 5": each of the counts goes somewhere else. */
  private isPortion = (k: number): boolean => isCount(this.tokens[k]) && /^(?:for|to|at|para)$/.test(this.value(k + 1));

  /** The atom of the "for" in "3 ea for the north unit", or -1. The place itself may have been read as the job. */
  private goesTo(k: number): number {
    if (!isCount(this.tokens[k])) return -1;
    const next = this.tokens[k + 1]?.unit && this.tokens[k + 1].kind !== "number" ? this.tokens[k + 1].next : this.tokens[k].unitNext;
    const figure = this.atoms[next + 1]?.kind === "number";
    return SENT_TO.test(this.atoms[next]?.text ?? "") && !figure && !this.countsNothing(k, k + 1, null) ? next : -1;
  }

  /** The token who gets the count starts with: the van in "van 1 gets 4", or -1. */
  private takenBy(k: number): number {
    if (k < 2 || !isCount(this.tokens[k]) || !GIVES.test(this.value(k - 1))) return -1;
    const from = isCount(this.tokens[k - 2]) ? k - 3 : k - 2;
    const isTaker = GROUPS.has(this.value(from)) || TAKER.test(this.value(from));
    return isTaker && !/^(?:each|every|per|cada)$/.test(this.value(from - 1)) ? from : -1;
  }

  /** Where the counts stand that are only for somebody or some place. */
  portionsAt(): number[] {
    return this.tokens.flatMap((_, k) => (this.goesTo(k) >= 0 || this.takenBy(k) >= 0 ? [k] : []));
  }

  /** "QO120: 10 for the shop, 6 for the van", and no count for all of them: what the portions come to. */
  portions(): Reading[] {
    const { tokens } = this;
    const at = this.portionsAt();
    if (at.length < 2 || at.length > MOST_PORTIONS) return [];
    const total = at.reduce((sum, k) => sum + tokens[k].n, 0);
    const aside = at.map((k): [number, number] => {
      const from = this.goesTo(k);
      if (from < 0) return [tokens[this.takenBy(k)].at, tokens[k].at];
      let to = from + 1;
      for (let j = k + 1; tokens[j] && !at.includes(j); j++) {
        const { kind, value, at: start, next } = tokens[j];
        if (start < to) continue;
        const isPlace = kind === "chat" || kind === "unknown" || GROUPS.has(value) || (kind === "code" && GROUPS.has(value.toLowerCase().replace(/[-\d]{1,6}$/, ""))) || (kind === "number" && isNumbered(this.value(j - 1)));
        if (!isPlace) break;
        to = next;
      }
      return [from, to];
    });
    const used = at.map((k): [number, number] => [tokens[k].at, Math.max(this.goesTo(k), tokens[k].next)]);
    // "12 QO120: 4 for the shop, 8 for the job" says itself how many.
    const isAside = (token: Token) => aside.some(([from, to]) => token.at >= from && token.at < to);
    const whole = tokens.filter((token, k) => isCount(token) && token.n < 1000 && !at.includes(k) && !isAside(token) && !isSupply(token) && (this.leads(k) || token.n === total));
    if (whole.length > 0) {
      const told = whole[0].n === total ? this.numbers().find(({ qty, used: own }) => qty === total && own.some(([from, to]) => whole[0].at >= from && whole[0].at < to)) : undefined;
      return told ? [{ ...told, prior: 100, aside: [...told.aside, ...used, ...aside] }] : [];
    }
    const { unit } = tokens[at[0]];
    return [reading(98, total, unit, used, { aside, how: listed(at.map((k) => tokens[k].n)) })];
  }

  /** "Qty 100, 250 and 500": the first of them, and a question. */
  breaks(): Reading[] {
    for (let k = 0; k < this.tokens.length; k++) {
      const priced = pricedAt(this.tokens, k);
      if (!priced) continue;
      const used = this.around(k, priced.next);
      return [reading(100, priced.counts[0], priced.unit, [used], { ask: `They ask for prices at ${listed(priced.counts)}. Which count do they want?` })];
    }
    return [];
  }

  /** "Par 6, have 2": what brings them back up to it. "Min 10, have 4" leaves open how many they want. */
  refills(): Reading[] {
    const { tokens } = this;
    const kept = tokens.findIndex(({ value }) => KEPT.test(value));
    if (kept < 0) return [];
    const [k, j, more] = tokens.flatMap((token, i) => (i > kept && isCount(token) && (token.unit === null || !isMeasure(token.unit)) ? [i] : []));
    if (k === undefined || j === undefined || more !== undefined || k > kept + 4 || tokens.slice(kept + 1, k).some(({ value }) => !/^(?:level|is|are|of|at|the|stock|qty|=|:|-)$/.test(value))) return [];
    const [from, to] = [tokens[kept].at, tokens.at(-1)!.next];
    const said = this.raw.slice(this.atoms[tokens[k].at].start, this.atoms[to - 1].end).toLowerCase();
    if (!ON_HAND.test(said)) return [];
    const [par, held] = [tokens[k].n, tokens[j].n];
    const used: [number, number][] = [[from, to]];
    if (/^min/.test(this.value(kept))) return [reading(103, null, null, used, { ask: `They keep at least ${par} and have ${held}. How many do they want?` })];
    if (held >= par) return [reading(103, par, null, used, { enough: [from, to] })];
    return [reading(103, par - held, null, used, { how: `Par ${par} less the ${held} they have` })];
  }

  /** "Up to 15", "10 max": the words, when a count is only the most they want. */
  private limit(k: number, next: number): string | null {
    const from = this.atoms[this.tokens[k].at].start;
    const before = AT_MOST.exec(this.raw.slice(Math.max(0, from - LOOK_AROUND), from).toLowerCase().replace(/\s+/g, " "));
    const last = this.tokens[Math.min(next, this.tokens.length) - 1];
    if (before) return `${before[0].trim()} ${this.raw.slice(from, this.atoms[last.next - 1].end)}`;
    const behind = MOST_BEHIND.exec(this.tokens.slice(next, next + 2).map(({ value }) => value).join(" "));
    return behind && (behind[0] !== "or" || behind[0].length > 2) ? `${this.raw.slice(from, this.atoms[last.next - 1].end)} ${behind[0]}` : null;
  }

  /** "-4 QO230": four to send back, or a slip. In a list where the rows open with a dash it is a bullet. */
  private isMinus(k: number): boolean {
    const { at } = this.tokens[k];
    const [dash, count] = [this.atoms[at - 1], this.atoms[at]];
    if (!this.leads(k) || dash?.text !== "-" || count.gap !== TOUCHING || (at > 1 && dash.gap === TOUCHING)) return false;
    const rowBefore = this.raw.slice(Math.max(0, dash.start - LOOK_AROUND), dash.start).trimEnd().split("\n").at(-1) ?? "";
    const [, ...after] = this.raw.slice(dash.start, dash.start + LOOK_AROUND).split("\n");
    const isDashed = (row: string) => /^\s{0,8}-[^\s-]/.test(row);
    const opens = at === 1 || dash.gap >= NEW_ROW;
    return !opens || /^\s{0,8}\d/.test(rowBefore) || !(isDashed(rowBefore) || isDashed(after.find((row) => row.trim()) ?? ""));
  }

  /** The 12 of "12A48". */
  private isStuck(k: number): boolean {
    const [count, part] = [this.tokens[k], this.tokens[k + 1]];
    // "4B68" says it plainly enough.
    return count.n >= 10 && part?.kind === "part" && part.at === count.next && this.atoms[part.at].gap === TOUCHING && /^[a-z]$/.test(this.atoms[part.at].text);
  }

  /** "2 pallets of BR20-W", "1 skid 12-2 romex": what they count in, and nobody here knows how many that is. */
  private inBulk(k: number): boolean {
    const word = this.tokens[k + 1];
    return word !== undefined && word.unit === null && FREIGHT.test(word.value) && !NO_LOAD.test(this.value(k + 2));
  }

  /** "(10-pack) qty: 2", "10/pk, 2", "box of 100, 3": so many come in one, and how many of those they want. */
  packs(): Reading[] {
    const { tokens } = this;
    const isPack = (token: Token | undefined) => token?.unit != null && token.kind !== "number" && !isMeasure(token.unit) && token.unit !== "EA" && !TIMES[token.unit];
    for (let j = 0; j < tokens.length; j++) {
      if (!isCount(tokens[j]) || tokens[j].n < 2) continue;
      const marked = /^(?:-|\/|per)$/.test(this.value(j + 1)) && isPack(tokens[j + 2]);
      const isBehindCount = tokens[j - 1] !== undefined && isCount(tokens[j - 1]);
      const spaced = !marked && isPack(tokens[j + 1]) && (isBehindCount ? /^(?:packs?|pks?)$/ : /^(?:pack|pk)$/).test(this.value(j + 1));
      const behind = this.value(j - 1) === "of" && isPack(tokens[j - 2]) && !(tokens[j - 3] && isCount(tokens[j - 3]));
      // "1 case (12) of WD40"
      const beside = this.wrapped(j, j + 1) && isPack(tokens[j - 2]) && tokens[j - 3] !== undefined && isCount(tokens[j - 3]);
      if (!marked && !spaced && !behind && !beside) continue;
      const [from, to] = beside ? [j - 1, j + 2] : behind ? [j - 2, j + 1] : [j, marked ? j + 3 : j + 2];
      const unit = behind || beside ? tokens[j - 2].unit : tokens[to - 1].unit;
      const size = tokens[j].n;
      const holds = (i: number) => isPack(tokens[i + 1]) && (i + 1 < from || i + 1 >= to);
      const isWanted = (i: number) => (i < from || i >= to) && isCount(tokens[i]) && !isMeasure(tokens[i].unit) && this.prior(i, holds(i) ? i + 2 : i + 1, holds(i) ? tokens[i + 1].unit : null) >= COUNTED;
      // "4 24-packs": the count stands right in front.
      const k = (marked || spaced) && isBehindCount ? j - 1 : tokens.findIndex((_, i) => isWanted(i));
      const wrapped = this.value(from - 1) === "(" && this.value(to) === ")";
      const said: [number, number] = [tokens[wrapped ? from - 1 : from].at, tokens[wrapped ? to : to - 1].next];
      // "QO120 (6-pack)": one of those.
      if (k < 0 && !behind && this.value(to - 1) === "pack") return [reading(94, 1, unit, [said], { inEach: size, packed: true })];
      if (k < 0) continue;
      const count = tokens[k].n;
      // "2 cases, 10 to a box" leaves open how many boxes make a case.
      if (holds(k) && tokens[k + 1].unit !== unit) continue;
      const used = [said, this.around(k, holds(k) ? k + 2 : k + 1)];
      if (holds(k) || count < size || count % size !== 0) return [reading(102, count, unit, used, { inEach: size })];
      // "100/box, 300" are 300 pieces. "(10-pack) qty: 20" may be 20 packs.
      const isOpen = this.value(j + 1) === "-" && tokens.slice(Math.max(0, k - 2), k + 2).some(({ value }) => QUANTITY_WORDS.has(value));
      return [reading(102, count, null, used, isOpen ? { ask: `They wrote ${count}, and ${size} to a ${unitWord(unit!, 1)}. Is that ${count} pieces?` } : {})];
    }
    return [];
  }

  /** "Each floor gets 4 of these", "7 classrooms get 2". */
  private isShare(k: number): boolean {
    const said = this.tokens.slice(Math.max(0, k - 5), k).map(({ value }) => value);
    if (/\b(?:each|every|cada)(?: \w{1,15}){0,3} (?:gets?|needs?|takes?|has|requires?|with|w|llevan?|necesitan?)$/.test(said.join(" "))) return true;
    return GROUPS.has(said.at(-2) ?? "") && GIVES.test(said.at(-1) ?? "") && this.tokens.slice(0, k).some((_, i) => groupAt(this.tokens, i) === k - 2);
  }

  /** The 5 of "5 units each gets 2 QO120" and of "2 QO120 each for 5 units": how many share, and never how many goods. */
  private countsSharers(k: number): boolean {
    const { tokens } = this;
    const group = groupAt(tokens, k);
    if (group < 0) return false;
    const other = tokens.findIndex((token, i) => i !== k && isCount(token) && groupAt(tokens, i) < 0);
    // "14 units, each needs a QO120"
    const each = tokens.findIndex(({ value }, i) => i > group && EACH.has(value));
    if (each > 0 && each <= group + 2 && GIVES.test(this.value(each + 1))) return true;
    if (other < 0) return false;
    if (tokens.some(({ value }, i) => (i > other || i > group) && (EACH.has(value) || PER.has(value)))) return true;
    return other > group && GIVES.test(this.value(group + 1)) && tokens[other + 1]?.kind === "part";
  }

  /** "So 20 total", "24 in all", "total of 24", "so 14 of each": they did the sum themselves. */
  private isTotal(k: number, next: number): boolean {
    const after = this.tokens.slice(next, next + 2).map(({ value }) => value).join(" ");
    const before = this.tokens.slice(Math.max(0, k - 4), k).map(({ value }) => value).join(" ");
    if (/^(?:total|altogether|all (?:together|told|in)|in (?:all|total)|en total)\b/.test(after)) return true;
    if (this.value(k - 1) === "=") return this.leadsToSum(k - 1);
    return /(?:\btotal(?: (?:of|is))?|\btotal(?:ing|ling)|\bmakes|\bcomes (?:out )?to|\bso(?: (?:i|we|that's|thats|need|makes|just|call|it|is)){0,3})$/.test(before);
  }

  /** "2 x 10 = 20" and "6 for each of 4 floors = 24" are sums. In "10 QO120 = 20" two counts stand side by side. */
  private leadsToSum(sign: number): boolean {
    const before = this.tokens.slice(0, sign);
    return !before.some(isCount) || before.some(({ value }, i) => /^(?:[x*+]|times|plus)$/.test(value) || EACH.has(value) || PER.has(value) || groupAt(this.tokens, i) >= 0);
  }

  /** What they wrote for one of them next to a total. */
  private shareBeside(k: number): number {
    const other = this.tokens.find((token, i) => i !== k && isCount(token) && groupAt(this.tokens, i) < 0);
    return other?.n ?? 0;
  }

  private trails(k: number, next: number): boolean {
    return Math.max(next, k + 1) > this.last;
  }

  private wrapped(k: number, next: number): boolean {
    return this.value(k - 1) === "(" && this.value(next) === ")";
  }

  /** "Van 3", "my 608 card", "14 days", "at 630": numbers that count nothing anybody sells. */
  private countsNothing(k: number, next: number, unit: Unit | null): boolean {
    let after = next;
    while (LINKS.has(this.value(after))) after++;
    const before = this.value(k - 1);
    if ((isNotForSale(this.value(after)) && !isGoods(this.tokens[after])) || WHOSE.has(before)) return true;
    // "4 units, each unit gets 2 of these"
    const group = this.value(after);
    if ((GROUPS.has(group) && (this.sharers.get(singular(group)) ?? -1) >= after) || this.countsSharers(k)) return true;
    // "Total should be under $200"
    if (before === "$") return true;
    // "the 1900 block of Auburn"
    if (this.value(after) === "block" && this.value(after + 1) === "of") return true;
    // "I'll be by around 10"
    const time = /^(?:around|about|like)$/.test(before) ? this.value(k - 2) : before;
    // "Building 4" is which one. "We are in the back building, 4 QO120" is not.
    const parted = k > 0 && this.tokens[k - 1].next !== this.tokens[k].at;
    // "3rd floor 4 QO120": the floor has been told already.
    const isTold = k > 0 && WHICH_ONE.test(this.atoms[this.tokens[k - 1].at - 1]?.text ?? "");
    return !unit && ((isNumbered(before) && !parted && !isTold) || (WHEN.has(time) && this.trails(k, next)));
  }

  /** "370 or 440", "115/230": supplies, said two at a time. */
  private isEitherSupply(k: number, next: number): boolean {
    const beside = (mark: number, other: number) => {
      const token = this.tokens[other];
      return token !== undefined && isBare(token) && isSupply(token) && /^(?:or|to|o|a|-|\/)$/.test(this.value(mark));
    };
    return isSupply(this.tokens[k]) && (beside(k - 1, k - 2) || beside(next, next + 1));
  }

  /** How likely a number at this place, in this dress, is the count. */
  private prior(k: number, next: number, unit: Unit | null): number {
    const { tokens } = this;
    const before = this.value(k - 1);
    const label = before === ":" || before === "=" || before === "." || before === "#" ? this.value(k - 2) : before;
    // The 5 of "the no. 5 pipe dope" and of "pipe dope no 5" says which one. "Not 5, no 4" does not.
    if (label === "no" && !unit && (before === "." || this.trails(k, next) || /^(?:the|an?|our|your)$/.test(this.value(k - 2)))) return NEVER;
    // "Each one gets 4 of these"
    if (this.isDenied(k) || (tokens[k].spoken && tokens[k].n === 1 && (EACH.has(before) || PER.has(before)))) return NEVER;
    if (tokens.slice(next + 1, next + 3).some((other, i) => isCount(other) && this.isDenied(next + 1 + i))) return 100;
    if (QUANTITY_WORDS.has(label) || QUANTITY_WORDS.has(this.value(next))) return 100;
    if (k > this.first && this.isPortion(k) && tokens.some((_, i) => i !== k && this.isPortion(i))) return 62;
    // "Replace smoke alarms, 6 units, 120V": units of what they just named.
    const setApart = /^[,:-]$/.test(before) || (k > 0 && tokens[k - 1].next !== tokens[k].at);
    const isNamed = tokens.slice(0, k).some(tells);
    if (/^units?$/.test(this.value(next)) && setApart && isNamed && !this.sharers.has("unit")) return 80;
    if (this.countsNothing(k, next, unit) || this.isEitherSupply(k, next)) return NEVER;
    const leads = this.leads(k);
    const trails = this.trails(k, next);
    // "Pressure switch, 30-50" is what it is set to.
    if (leads && trails && !unit && /^\d+[-/]\d+$/.test(tokens[k].value)) return INSIDE;
    if (trails && isLeader(before)) return 96;
    if (this.wrapped(k, next)) return leads || trails ? 95 : 70;
    // "1 SPP6 (sorry 2)"
    if (this.value(next) === ")" && SORRY.has(before) && this.value(k - 2) === "(") return 97;
    // "GFCI outlets (4, 20 amp, white)"
    const cut = (at: number) => at > 0 && tokens[at] !== undefined && tokens[at - 1].next !== tokens[at].at;
    if (before === "(" && (this.value(next) === "," || cut(next)) && isNamed) return 80;
    if (isMeasure(unit)) {
      // "500' roll" says how long the roll is.
      const packed = tokens[next]?.unit && !isMeasure(tokens[next].unit) && tokens[next].kind !== "number";
      return packed ? 35 : unit === "LB" ? 45 : leads ? 82 : trails ? 70 : 50;
    }
    if (leads && /^[x*]$/.test(this.value(next))) return 95;
    // "QO120 x 10 breakers"
    const behindPart = tokens[k - 2] !== undefined && isPartNumber(tokens[k - 2]) && !/^[x*]$/.test(this.value(next));
    if (/^[x*]$/.test(before) && (trails || unit || behindPart)) return 94;
    if (/^[x*]$/.test(this.value(next)) && trails) return 90;
    if (unit) return leads ? 93 : trails ? 90 : 78;
    const spoken = tokens[k].spoken ? 4 : 0;
    // A thousand of anything without a unit is rare, and so is a part number that is asked for by its own count.
    const doubt = (tokens[k].n >= 10_000 ? 45 : tokens[k].n >= 1000 ? 20 : 0) + (tokens[k].n >= 100 && tokens[k].means.some((m) => m.startsWith("p:")) ? 12 : 0);
    if (leads) return (this.value(next) === "-" ? 88 : 82) + spoken - doubt;
    if (!trails) {
      const [behind, after] = [tokens[k - 1], tokens[next]];
      // "Phase two, it's thirty six of the 2x2 panels."
      if (this.value(next) === "of" && after && !after.unit) return COUNTED + 2;
      if (this.followsNeed(k) || this.isShare(k)) return 80 - doubt;
      // "QO120: 4 now, 6 next week", "QO120 in 10, 50 and 100"
      if (this.firstNamed < k && next > this.lastWord) return 62 - doubt;
      // "The big fan takes two B68s."
      if (after?.kind === "part" && tokens[k].n < 100 && behind?.kind !== "word") return COUNTED + 2;
      // "BAL-EM3558T    2", and the description on the row below.
      return behind && isPartNumber(behind) && after && this.atoms[after.at].gap >= NEW_ROW ? COUNTED : INSIDE;
    }
    if (tokens[k].spoken && tokens[k].n === 1) return WANTING.has(before) ? 90 : NEVER;
    if (WANTING.has(before) && !isSupply(tokens[k])) return 85 - doubt;
    // The grouper took out the comma in "portable generator, 1".
    const parted = k > 0 && tokens[k - 1].next !== tokens[k].at;
    // "24v coil. Two please."
    if (parted && tokens[k].spoken && tokens.slice(next).every(isMark)) return 96;
    const plain = parted || before === "-" || before === ":" || before === "=" || before === "," ? 80 : tokens[k - 1] && isPartNumber(tokens[k - 1]) ? 78 : 60;
    // The 440 behind "35/5 cap" says more about the cap than about how many.
    return plain - doubt - (isSupply(tokens[k]) ? (plain > COUNTED ? 25 : 40) : 0);
  }

  /** The atoms of a stretch of tokens, with the brackets and the x around them. */
  private around(k: number, next: number): [number, number] {
    const { tokens } = this;
    const wrapped = this.wrapped(k, next);
    let from = wrapped ? k - 1 : k;
    let to = wrapped ? next + 1 : next;
    if (/^[x*]$/.test(this.value(from - 1)) && !this.leads(k)) from--;
    else if (/^[x*]$/.test(this.value(to)) || this.value(to) === "of") to++;
    if (QUANTITY_WORDS.has(this.value(from - 1))) from--;
    else if (/^[:=.#]$/.test(this.value(from - 1)) && QUANTITY_WORDS.has(this.value(from - 2))) from -= 2;
    if (QUANTITY_WORDS.has(this.value(to))) to++;
    return [tokens[from].at, tokens[to - 1].next];
  }

  /** The atom after "each", or "of each", when a count goes for several things. */
  private eachAfter(next: number): number | null {
    if (EACH.has(this.value(next))) return next + 1;
    if (this.value(next) === "of" && EACH.has(this.value(next + 1))) return next + 2;
    return EACH.has(this.value(next - 1)) || this.tokens[next - 1]?.unit === "EA" ? next : null;
  }

  /** "BX 2 wire nuts", "LEN 6 strut": the unit stands first in lists that a machine printed. */
  private unitAhead(k: number): Unit | null {
    const ahead = this.tokens[k - 1];
    if (ahead?.kind !== "unit" || isBehind(ahead.unit) || this.tokens[k].unit || !this.leads(k)) return null;
    return /^(?:a|an|the|una?)$/.test(this.value(k - 2)) ? null : ahead.unit;
  }

  /** "THHN BLACK RL 4": at the end of a row, too, the unit in front of the count is its own. */
  private unitBefore(k: number, next: number): Unit | null {
    const before = this.tokens[k - 1];
    const isOwn = k > 1 && before?.kind === "unit" && !isBehind(before.unit) && !this.tokens[k].unit && !this.leads(k) && this.trails(k, next);
    return isOwn && this.tokens[k - 2].kind !== "number" && !/^(?:a|an|one|per|\/|una?)$/.test(this.value(k - 2)) ? before.unit : null;
  }

  /** "2 - boxes 74B wire nuts": the unit behind the dash. */
  private unitBehindDash(k: number): number | null {
    const unit = this.tokens[k + 2];
    return this.value(k + 1) === "-" && this.leads(k) && unit?.kind !== "number" && unit?.unit && !isBehind(unit.unit) ? k + 2 : null;
  }

  /** "5 C 1/2 EMT CONNECTOR", "2 M 12 THHN": the hundred and the thousand of a printed list, in front of the goods. */
  private lettered(k: number): Reading | null {
    const [count, letter, goods] = this.tokens.slice(k, k + 3);
    if (count.unit || !this.leads(k) || !/^[cm]$/.test(letter?.value ?? "") || !goods || this.atoms[letter.next].gap === TOUCHING) return null;
    if (!(tells(goods) || goods.kind === "number") || this.tokens.slice(k + 2, k + 6).some(({ value }) => LETTERED.test(value))) return null;
    const used: [number, number][] = [[count.at, letter.next]];
    if (count.n >= PRICED_BY) return reading(94, count.n, null, used, { ask: `They wrote ${count.value} ${letter.value.toUpperCase()}. Is that ${count.value} in all?` });
    const said = `${count.value} ${letter.value === "c" ? "hundred" : "thousand"}`;
    return reading(94, count.n, printedUnit(letter.value), used, { ...(!this.isCapital(letter) && { ask: `They wrote “${count.value} ${letter.value}”. Is that ${said}?` }) });
  }

  /** "Not 10" in "6 BR115 not 4". */
  private denial(): { range: [number, number]; words: string } | null {
    const k = this.tokens.findIndex((token, i) => i > 1 && isCount(token) && this.isDenied(i));
    if (k < 0) return null;
    const from = this.deniedFrom(k);
    return { range: [this.tokens[from].at, this.tokens[k].next], words: `not ${this.value(k)}` };
  }

  /** "Not 10", "instead of the 10": where the words start that take a number back, or -1. */
  private deniedFrom(k: number): number {
    const before = /^(?:the|those|my)$/.test(this.value(k - 1)) ? k - 1 : k;
    if (this.value(before - 1) === "not") return before - 1;
    return before > 1 && /^(?:instead of|rather than)$/.test(`${this.value(before - 2)} ${this.value(before - 1)}`) ? before - 2 : -1;
  }

  private isDenied = (k: number): boolean => this.deniedFrom(k) >= 0;

  /** The 10 of "x 10, sorry 12": a count taken back at once, with nothing but small words up to the new one. */
  private takenBack(k: number): { range: [number, number]; words: string } | null {
    let sorry = false;
    for (let j = k - 1; j >= 0 && j >= k - 5; j--) {
      const token = this.tokens[j];
      if (isCount(token)) {
        const from = j > 0 && /^[x*-]$/.test(this.value(j - 1)) ? j - 1 : j;
        return sorry ? { range: [this.tokens[from].at, this.tokens[k].at], words: `not ${token.value}` } : null;
      }
      if (!isMark(token)) return null;
      sorry ||= SORRY.has(token.value);
    }
    return null;
  }

  numbers(): Reading[] {
    const found: Reading[] = [];
    const denial = this.denial();
    this.tokens.forEach((token, k) => {
      const part = token.kind === "number" && token.unit !== null && !isMeasure(token.unit) && token.n > 0 && token.n < 1000;
      if (!isCount(token) && !part) return;
      const before = this.unitBefore(k, k + 1);
      const ahead = this.unitAhead(k) ?? before;
      const dashed = this.unitBehindDash(k);
      const { qty, unit, next } = multiplied(this.tokens, dashed ?? k, token.n, token.unit ?? ahead ?? (dashed ? this.tokens[dashed].unit : null));
      const range = this.rangeAfter(k, next);
      const end = range ? range.next : next;
      const each = this.eachAfter(end);
      const bulk = this.inBulk(k);
      const to = each ?? (bulk ? end + 1 : end);
      const back = this.takenBack(k);
      // In two columns of a table it is a unit and a count.
      const isPack = before !== null && before !== "EA" && PACKED.has(token.n) && this.atoms[token.at].gap < APART;
      const isTotal = this.isTotal(k, end) && this.tokens.length > 1;
      const prior = back || isTotal ? 100 : isPack ? 76 : this.prior(k, to, unit);
      const others = isTotal ? this.tokens.flatMap((other, i): [number, number][] => (i !== k && isCount(other) ? [[other.at, this.tokens[Math.max(i, groupAt(this.tokens, i))].next]] : [])) : [];
      const deny = back ?? denial;
      const most = this.limit(k, end);
      const read = reading(prior, range ? Math.max(range.n, qty) : qty, unit ?? range?.unit ?? (bulk ? "LOAD" : null), [this.around(ahead ? k - 1 : k, to)], {
        each: each !== null,
        coded: token.n >= 100 && token.n % ROUND !== 0 && token.means.some((m) => m.startsWith("p:")),
        vague: range ? `${token.value} to ${range.n}` : null,
        ...(this.isStuck(k) && { ask: `They wrote “${this.raw.slice(this.atoms[token.at].start, this.atoms[this.tokens[k + 1].next - 1].end)}”. Is that ${token.value} of them?` }),
        ...(bulk && { ask: `They asked for ${token.value} ${this.value(k + 1)}. How many is that?` }),
        ...(this.isMinus(k) && { ask: `They wrote “-${token.value}”. Is that ${token.value} to order, or a return?` }),
        ...(isPack && { ask: `They wrote “${this.value(k - 1)} ${token.value}”. Is that ${token.value} ${unitWord(before, token.n)}, or one ${unitWord(before, 1)} of ${token.value}?` }),
        ...(isTotal && { whole: this.shareBeside(k), aside: others }),
        ...(most && { ask: `They wrote “${most}”. Is ${token.n} the count?` }),
        ...(deny && { aside: [deny.range], denied: deny.words }),
      });
      found.push(read);
      const lettered = this.lettered(k);
      if (lettered) found.push(lettered);
      const size = this.tokens[to + 1];
      if (unit && !isMeasure(unit) && this.value(to) === "of" && size && isCount(size) && !size.unit) {
        // "2 boxes of 50 wire nuts", as against "2 rolls of 12 thhn".
        found.push({ ...read, prior: prior + 1, inEach: size.n, used: [[read.used[0][0], size.next]] });
      }
    });
    return found;
  }

  /** "10 to 12", "10 or 12". */
  private rangeAfter(k: number, next: number): { n: number; unit: Unit | null; next: number } | null {
    const other = this.tokens[next + 1];
    if (!/^(?:to|or|o)$/.test(this.value(next)) || !other || !isCount(other) || other.n < this.tokens[k].n) return null;
    // "370 or 440" are volts.
    if (isSupply(this.tokens[k]) && isSupply(other)) return null;
    const { qty, unit, next: after } = multiplied(this.tokens, next + 1, other.n, other.unit);
    return { n: qty, unit, next: after };
  }

  /** "a couple boxes", "a dozen", "a box of", "a few", "another". */
  words(): Reading[] {
    const found: Reading[] = [];
    this.tokens.forEach((token, k) => {
      if (token.kind === "number") return;
      const article = /^(?:a|an|the|una?|another)$/.test(this.value(k - 1)) ? k - 1 : k;
      const leads = this.leads(article);
      if (token.value === "couple" || token.value === "few" || token.value === "several" || (token.value === "some" && leads)) {
        const next = this.value(k + 1) === "of" || this.value(k + 1) === "more" ? k + 2 : k + 1;
        const after = this.tokens[next];
        const counted = after?.unit && after.kind !== "number" ? multiplied(this.tokens, next, 2, after.unit) : { qty: 2, unit: null, next };
        const couple = token.value === "couple";
        const words = couple ? "a couple" : token.value === "some" ? "some" : token.value === "few" ? "a few" : "several";
        found.push(reading(leads ? 90 : 60, couple ? counted.qty : null, counted.unit, [this.around(article, Math.max(next, counted.next))], { vague: words }));
        return;
      }
      if (token.unit && token.kind !== "part") {
        // "a box of wire nuts" has no number, and still says one. A dozen says twelve.
        const times = TIMES[token.unit];
        const { qty, unit, next } = multiplied(this.tokens, k, 1, token.unit);
        const of = this.value(next) === "of";
        if (times) found.push(reading(leads ? 90 : 65, qty, unit, [this.around(article, next)]));
        else if (leads && !isMeasure(token.unit) && (article < k || of) && token.unit !== "EA") found.push(reading(ouncesIn(token.unit) === null ? 76 : 88, 1, token.unit, [this.around(article, next)]));
        // "Some nu-brite, a gallon"
        else if (ouncesIn(token.unit) !== null && article < k && this.trails(article, next)) found.push(reading(70, 1, token.unit, [this.around(article, next)]));
        return;
      }
      if (leads && article < k && token.unit === null && FREIGHT.test(token.value) && this.value(k + 1) === "of") {
        found.push(reading(76, 1, "LOAD", [this.around(article, k + 1)], { ask: `They asked for a ${token.value}. How many is that?` }));
        return;
      }
      const alone = this.oneMore(k);
      if (alone) found.push(alone);
      // "A new contactor" is one as well.
      const goods = this.tokens[/^(?:new|spare|replacement|good|regular|plain|standard|nuev[oa])$/.test(this.value(k + 1)) ? k + 2 : k + 1];
      // "14 units, each one needs a 35/5 cap"
      const isShared = GIVES.test(this.value(k - 1)) && this.tokens.slice(0, k).some((_, i) => groupAt(this.tokens, i) >= 0);
      const single = !alone && /^(?:a|an|another|una?)$/.test(token.value) && (leads || isShared) && goods && !isMark(goods) && !isCount(goods);
      if (single) found.push(reading(45, 1, null, [this.around(k, k + 1)]));
    });
    return found;
  }

  /**
   * "2 gallons of nu-brite" is so much of it, in whatever we have it in. "A 5 gallon
   * bucket" and "3 1qt bottles" are containers, and say how much is in each. An item
   * of just that size is found without this, by the size alone.
   */
  volumes(): Reading[] {
    return this.tokens.flatMap((token, k) => {
      const [meaning] = token.means;
      if (token.kind !== "fact" || !meaning?.startsWith("@holds=") || !(token.n > 0)) return [];
      const holds = Number(meaning.slice("@holds=".length));
      const word = this.atoms[token.next - 1].text;
      const behind = this.tokens[k + 1];
      const container = behind?.kind === "unit" && ouncesIn(behind.unit) === null ? behind : null;
      const next = container ? k + 2 : k + 1;
      const before = /^[x*-]$/.test(this.value(k - 1)) ? k - 2 : k - 1;
      const count = this.tokens[before];
      const unit = container?.unit ?? null;
      const counted = count && isCount(count) && !count.unit ? [reading(this.leads(before) ? COUNTED : 62, count.n, unit, [this.around(before, next)], { holds })] : [];
      // The 77 of "yellow 77 1 qt" counts nothing, though it stands where a count would.
      if (counted.length > 0 && (container || this.leads(before))) return counted;
      const article = /^(?:an?|another|una?)$/.test(this.value(k - 1)) ? k - 1 : k;
      if (container) {
        if (/s$/.test(container.value)) return [reading(INSIDE, null, unit, [this.around(k, next)], { holds })];
        return [
          reading(50, 1, unit, [this.around(k + 1, next), ...(article < k ? [this.around(article, k)] : [])]),
          reading(40, 1, unit, [this.around(article, next)], { holds }),
        ];
      }
      const amount = unitOf(word);
      if (ouncesIn(amount) === null) return counted;
      // "5 gallon nu-brite" is one pail of it. "5 gallons" and "5 gal" are so much in all.
      if (token.n > 1 && word.length > 3 && !word.endsWith("s")) return [...counted, reading(INSIDE, 1, null, [this.around(article, next)], { holds })];
      return [...counted, reading(this.leads(k) ? 82 : this.trails(k, next) ? 70 : 50, token.n, amount, [this.around(k, next)])];
    });
  }

  /** "Need another", "get me a new one", "send a replacement": one of what they were speaking of. */
  private oneMore(k: number): Reading | null {
    // "The motor is a 1/3 hp 1075. Send one."
    if (this.value(k) === "one" && k > 0 && ASKS_FOR.test(this.value(k - 1)) && this.tokens.slice(k + 1).every(isMark)) return reading(80, 1, null, [[this.tokens[k].at, this.tokens[k].next]]);
    if (!/^(?:an?|another|una?|otr[oa])$/.test(this.value(k))) return null;
    let next = k + 1;
    while (next < k + 3 && /^(?:brand|new|good|fresh|spare|nuev[oa])$/.test(this.value(next))) next++;
    const [word, isOther] = [this.value(next), /^(?:another|otr[oa])$/.test(this.value(k))];
    const names = /^(?:one|replacement)$/.test(word);
    if (!names && !isOther) return null;
    const after = this.tokens[names ? next + 1 : next];
    if (after && !(after.kind === "chat" && !/^(?:of|for)$/.test(after.value)) && !isMark(after)) return null;
    return reading(80, 1, null, [[this.tokens[k].at, this.tokens[(names ? next + 1 : next) - 1].next]]);
  }

  /** "3 floors, 12 each", "2 per unit, 14 units", "12 each floor x 3 floors". */
  groups(): Reading[] {
    const { tokens } = this;
    const groups = tokens.flatMap((token, k) => (isCount(token) && GROUPS.has(this.value(k + 1)) ? [k] : []));
    if (groups.length !== 1) return [];
    const [g] = groups;
    const others = tokens.flatMap((token, k) => (k !== g && isCount(token) && !isMeasure(token.unit) ? [k] : []));
    const per = (k: number) => {
      const next = this.value(k + 1) === "of" ? k + 2 : tokens[k].unit && tokens[k + 1]?.unit ? k + 2 : k + 1;
      const each = EACH.has(this.value(next)) || EACH.has(this.value(next - 1));
      const perGroup = /^(?:per|a|each|every|por|cada)$/.test(this.value(next)) && GROUPS.has(this.value(next + 1));
      const times = /^[x*@]$/.test(this.value(k - 1)) || /^[x*]$/.test(this.value(next));
      return perGroup ? next + 2 : each ? next + (EACH.has(this.value(next)) ? 1 : 0) : times ? next : 0;
    };
    const k = others.find((other) => per(other) > 0);
    if (k === undefined) return [];
    const { qty, unit } = multiplied(tokens, k, tokens[k].n, tokens[k].unit);
    const total = qty * tokens[g].n;
    const from = /^(?:for|x|per|\*|times|by|on|in|at)$/.test(this.value(g - 1)) ? g - 1 : g;
    return [
      reading(99, total, unit, [[tokens[k].at, tokens[per(k) - 1].next]], {
        aside: [[tokens[from].at, tokens[g + 1].next]],
        how: `${tokens[g].n} ${this.value(g + 1)} with ${qty} each`,
      }),
    ];
  }

  /** "2-20A", "6 x 3/4 connectors": a count stuck to a size. */
  glued(reader: Reader): Reading[] {
    const { atoms } = reader;
    const token = this.tokens[this.first];
    if (!token || !this.leads(this.first) || token.next - token.at < 3 || token.kind === "part" || isPartNumber(token)) return [];
    const [count, mark, size] = atoms.slice(token.at, token.at + 3);
    if (count.kind !== "number" || !/^\d{1,4}$/.test(count.text) || size.gap > SPACED) return [];
    // "2 x 10-pack"
    const pack = this.tokens[this.value(this.first + 1) === "-" ? this.first + 2 : this.first + 1];
    if (/^[x*]$/.test(mark.text) && token.next === token.at + 3 && /^\d{1,4}$/.test(size.text) && pack?.unit && pack.kind !== "number" && !isMeasure(pack.unit) && pack.unit !== "EA" && !TIMES[pack.unit]) {
      return [reading(97, Number(count.text), pack.unit, [[token.at, pack.next]], { inEach: Number(size.text) })];
    }
    const dashed = mark.text === "-" && mark.gap === TOUCHING;
    // "Pressure switch, 30-50"
    if (dashed && this.last === this.first && /^\d+$/.test(size.text)) return [];
    const [least, most] = [Number(count.text), Number(size.text)];
    const isPair = dashed && token.next === token.at + 3;
    // "370-440 45/5 cap", "30-50 pressure switch"
    if (isPair && ((isSupplyFigure(least) && isSupplyFigure(most)) || /^(?:pressure|psi|press|lbs?|#)$/.test(this.value(this.first + 1)))) return [];
    // "100-150 wire nuts" is how many, give or take.
    if (isPair && least >= 10 && least < most && least % 5 === 0 && most % 5 === 0) {
      return [reading(82, most, null, [[token.at, token.next]], { vague: `${least} to ${most}` })];
    }
    // 6205-2RS1 is a bearing, and nobody writes 1,200 breakers that way.
    if (dashed && count.text.length > 3) return [];
    if (!dashed && !/^[x*]$/.test(mark.text)) return [];
    // 1-1/4 is a size people really use. 10-3/4 is ten of 3/4. And 20 x 25 x 2 is a filter.
    const isSize = (dashed && size.text.includes("/") && Number(count.text) < 5) || token.means.some((m) => m.startsWith("@dims=") && m.split("x").length > 2);
    const prior = isSize ? 42 : 76;
    return [reading(prior, Number(count.text), null, [[token.at, token.at + 2]])];
  }

  /** "2 1/2 connectors" is two of 1/2 as often as one of 2-1/2. */
  loose(reader: Reader): Reading[] {
    const token = this.tokens[this.first];
    if (!token?.loose || !this.leads(this.first)) return [];
    return [reading(66, Number(reader.atoms[token.at].text), null, [[token.at, token.at + 1]])];
  }
}

/** Nobody takes more words than this for one item, and junk without an end must not take forever. */
export const LONGEST_ASK = 200;

/** Every way to read how many a stretch of tokens asks for, likeliest form first. The last one is "not said". */
export function readingsOf(reader: Reader, tokens: Token[]): Reading[] {
  const counter = new Counter(tokens.slice(0, LONGEST_ASK), reader.atoms, reader.raw);
  const found = [...counter.refills(), ...counter.groups(), ...counter.portions(), ...counter.breaks(), ...counter.packs(), ...counter.numbers(), ...counter.volumes(), ...counter.words(), ...counter.glued(reader), ...counter.loose(reader)];
  found.sort((a, b) => b.prior - a.prior);
  // "1 ucp 210 pillow block": the count is there, so the other figure belongs to the item.
  const likely = found.filter(({ prior }) => prior > INSIDE || (prior > NEVER && found[0].prior < COUNTED));
  return [...likely, NO_QUANTITY];
}

/** "4 for the shop" and "van 1 gets 4": how many go to one place. */
export function isPortion({ atoms, raw }: Reader, tokens: Token[]): boolean {
  const isSent = ({ next }: Token) => atoms.slice(next, next + 2).some(({ text }) => SENT_TO.test(text));
  if (!tokens.some((token, k) => isCount(token) && (isSent(token) || (k > 0 && GIVES.test(tokens[k - 1].value))))) return false;
  return new Counter(tokens.slice(0, LONGEST_ASK), atoms, raw).portionsAt().length > 0;
}

/** Pack sizes said in passing: "100/box", "box of 100", "100 ct". They tell nothing new and count nothing. */
export function packSizes(tokens: Token[]): [from: number, to: number][] {
  const found: [number, number][] = [];
  tokens.forEach((token, k) => {
    if (!isCount(token)) return;
    const [next, after] = [tokens[k + 1], tokens[k + 2]];
    if (/^(?:\/|per|a)$/.test(next?.value ?? "") && after?.unit && !isMeasure(after.unit) && after.unit !== "EA") found.push([token.at, after.next]);
    else if (/^(?:ct|count)$/.test(next?.value ?? "")) found.push([token.at, next.next]);
  });
  return found;
}
