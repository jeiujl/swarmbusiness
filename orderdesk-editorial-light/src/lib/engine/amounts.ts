import type { Reader, Token } from "@/lib/engine/tokens";
import { SUPPLIES } from "@/lib/engine/figures";
import { NEW_ROW, SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { TIMES, type Unit } from "@/lib/engine/units";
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
  /** Words that took another count back: "12 not 10". */
  denied: string | null;
  /** The figure is a part number of ours as well, such as 2023. */
  coded: boolean;
}

const QUANTITY_WORDS = new Set(["qty", "quantity", "cant", "cantidad", "count", "total"]);
const EACH = new Set(["each", "ea", "apiece", "cada"]);
/** Things a building or a job has several of, so "12 per floor" can be multiplied. */
export const GROUPS = new Set(
  `floor floors story stories level levels unit units apartment apartments apt apts room rooms building buildings house houses home homes
  site sites store stores location locations job jobs truck trucks van vans suite suites office offices classroom classrooms kitchen
  kitchens bath baths bathroom bathrooms rtu rtus rooftop rooftops system systems condenser condensers door doors bay bays rack racks
  machine machines crew crews panel panels tech techs guys man men week weeks month months piso pisos`.split(/\s+/),
);

/** Between a count and what it counts. */
const LINKS = new Set(["of", "the", "more", "other", "full", "whole", "business", "working", "different", "separate"]);
/** One pair of these is one tool. */
const PAIRED = new Set(["plier", "stripper", "cutter", "snip", "glove", "glasses", "shear", "scissors", "klein", "linemen", "lineman", "dike", "crimper", "guantes", "lentes"]);
const WHOSE = new Set(["my", "your", "our", "their", "his", "her", "mi", "su", "tu"]);
const WHEN = new Set(["at", "by", "before", "after", "until", "till", "since"]);
/** In front of these, a "one" at the end counts: "from a 90 percent furnace, need one". */
const WANTING = new Set(["need", "needs", "want", "wants", "get", "gets", "send", "take", "give", "me", "us", "order", "grab", "just", "only", "qty", "quantity", "x"]);
/** Between two counts, these take the first one back: "10, no wait, 12". */
const SORRY = new Set(["sorry", "wait", "oops", "whoops", "actually", "rather", "correction", "scratch", "mean", "meant", "er", "perdon"]);
/** A run of dots or dashes that leads the eye across to the count. */
export const isLeader = (sign: string) => /^([._=~-])\1+$/.test(sign);

const NEED = /^(?:need|needs|want|wants)$/;

const isMark = (token: Token) => token.kind === "sign" || token.kind === "chat" || token.kind === "skip";
/** A part number, a maker or a measure is goods, whatever else the word may mean: "2 Gates A48". */
const isGoods = (token: Token | undefined) => token !== undefined && (token.kind === "part" || token.kind === "code" || token.kind === "brand" || token.kind === "fact");
/** "Scribbled 2 fuses": a word we do not know in front of a count. A short one may be half of a part number. */
const isAside = (token: Token) => token.kind === "unknown" && token.value.length > 4 && !/\d/.test(token.value);
const isBare = (token: Token) => token.kind === "number" && !Number.isNaN(token.n);
const isCount = (token: Token) => isBare(token) && Number.isInteger(token.n) && token.n > 0 && token.n < 200_000;
/** Lengths and weights are counts only when nothing better is in sight. */
export const isMeasure = (unit: Unit | null) => unit === "FT" || unit === "LB";
export const isSupply = ({ n, spoken }: Token) => !spoken && SUPPLIES.has(n);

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
  ) {
    this.first = Math.max(0, tokens.findIndex((token) => !isMark(token) && token.kind !== "unit" && !isAside(token)));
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

  /** "Each floor gets 4 of these". */
  private isShare(k: number): boolean {
    return /\b(?:each|every|cada)(?: \w{1,15}){0,3} (?:gets?|needs?|takes?|has|requires?|lleva|necesita)$/.test(this.tokens.slice(Math.max(0, k - 5), k).map(({ value }) => value).join(" "));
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
    if (GROUPS.has(group) && (this.sharers.get(singular(group)) ?? -1) >= after) return true;
    // "the 1900 block of Auburn"
    if (this.value(after) === "block" && this.value(after + 1) === "of") return true;
    // "I'll be by around 10"
    const time = /^(?:around|about|like)$/.test(before) ? this.value(k - 2) : before;
    return !unit && (isNumbered(before) || (WHEN.has(time) && this.trails(k, next)));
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
    // "Each one gets 4 of these"
    if (this.isDenied(k) || (tokens[k].spoken && tokens[k].n === 1 && EACH.has(before))) return NEVER;
    if (tokens.slice(next + 1, next + 3).some((other, i) => isCount(other) && this.isDenied(next + 1 + i))) return 100;
    if (QUANTITY_WORDS.has(label) || QUANTITY_WORDS.has(this.value(next))) return 100;
    if (k > this.first && this.isPortion(k) && tokens.some((_, i) => i !== k && this.isPortion(i))) return 62;
    if (this.countsNothing(k, next, unit) || this.isEitherSupply(k, next)) return NEVER;
    const leads = this.leads(k);
    const trails = this.trails(k, next);
    if (trails && isLeader(before)) return 96;
    if (this.wrapped(k, next)) return leads || trails ? 95 : 70;
    // "1 SPP6 (sorry 2)"
    if (this.value(next) === ")" && SORRY.has(before) && this.value(k - 2) === "(") return 97;
    if (isMeasure(unit)) {
      // "500' roll" says how long the roll is.
      const packed = tokens[next]?.unit && !isMeasure(tokens[next].unit) && tokens[next].kind !== "number";
      return packed ? 35 : unit === "LB" ? 45 : leads ? 82 : trails ? 70 : 50;
    }
    if (leads && /^[x*]$/.test(this.value(next))) return 95;
    // "QO120 x 10 breakers"
    const behindPart = tokens[k - 2]?.kind === "part" && !/^[x*]$/.test(this.value(next));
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
      return behind?.kind === "part" && after && this.atoms[after.at].gap >= NEW_ROW ? COUNTED : INSIDE;
    }
    if (tokens[k].spoken && tokens[k].n === 1) return WANTING.has(before) ? 90 : NEVER;
    if (WANTING.has(before) && !isSupply(tokens[k])) return 85 - doubt;
    // The grouper took out the comma in "portable generator, 1".
    const parted = k > 0 && tokens[k - 1].next !== tokens[k].at;
    const plain = parted || before === "-" || before === ":" || before === "=" || before === "," ? 80 : tokens[k - 1]?.kind === "part" ? 78 : 60;
    return plain - doubt - (isSupply(tokens[k]) ? 25 : 0);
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
    if (ahead?.kind !== "unit" || isMeasure(ahead.unit) || this.tokens[k].unit || !this.leads(k)) return null;
    return /^(?:a|an|the|una?)$/.test(this.value(k - 2)) ? null : ahead.unit;
  }

  /** "2 - boxes 74B wire nuts": the unit behind the dash. */
  private unitBehindDash(k: number): number | null {
    const unit = this.tokens[k + 2];
    return this.value(k + 1) === "-" && this.leads(k) && unit?.kind !== "number" && unit?.unit && !isMeasure(unit.unit) ? k + 2 : null;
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
      const ahead = this.unitAhead(k);
      const dashed = this.unitBehindDash(k);
      const { qty, unit, next } = multiplied(this.tokens, dashed ?? k, token.n, token.unit ?? ahead ?? (dashed ? this.tokens[dashed].unit : null));
      const range = this.rangeAfter(k, next);
      const end = range ? range.next : next;
      const each = this.eachAfter(end);
      const to = each ?? end;
      const back = this.takenBack(k);
      const prior = back ? 100 : this.prior(k, to, unit);
      const deny = back ?? denial;
      const read = reading(prior, range ? Math.max(range.n, qty) : qty, unit ?? range?.unit ?? null, [this.around(ahead ? k - 1 : k, to)], {
        each: each !== null,
        coded: token.n >= 100 && token.n % ROUND !== 0 && token.means.some((m) => m.startsWith("p:")),
        vague: range ? `${token.value} to ${range.n}` : null,
        ...(deny && { aside: [deny.range], denied: deny.words }),
      });
      found.push(read);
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
        else if (leads && !isMeasure(token.unit) && (article < k || of) && token.unit !== "EA") found.push(reading(76, 1, token.unit, [this.around(article, next)]));
        return;
      }
      const single = /^(?:a|an|another|una?)$/.test(token.value) && leads && this.tokens[k + 1] && !isMark(this.tokens[k + 1]) && !isCount(this.tokens[k + 1]);
      if (single) found.push(reading(45, 1, null, [this.around(k, k + 1)]));
    });
    return found;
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
    if (!token || !this.leads(this.first) || token.next - token.at < 3 || token.kind === "part") return [];
    const [count, mark, size] = atoms.slice(token.at, token.at + 3);
    if (count.kind !== "number" || !/^\d{1,4}$/.test(count.text) || size.gap > SPACED) return [];
    const dashed = mark.text === "-" && mark.gap === TOUCHING;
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
  const counter = new Counter(tokens.slice(0, LONGEST_ASK), reader.atoms);
  const found = [...counter.groups(), ...counter.numbers(), ...counter.words(), ...counter.glued(reader), ...counter.loose(reader)];
  found.sort((a, b) => b.prior - a.prior);
  // "1 ucp 210 pillow block": the count is there, so the other figure belongs to the item.
  const likely = found.filter(({ prior }) => prior > INSIDE || (prior > NEVER && found[0].prior < COUNTED));
  return [...likely, NO_QUANTITY];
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
