import { NO_QUANTITY, packSizes, readingsOf, type Reading } from "@/lib/engine/amounts";
import { askOf, type Ask } from "@/lib/engine/ask";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { sells } from "@/lib/engine/convert";
import type { Answer, Matcher } from "@/lib/engine/match";
import { perPhrases } from "@/lib/engine/multiples";
import type { Price } from "@/lib/engine/prices";
import { ruledOutIn } from "@/lib/engine/ruled-out";
import type { Range } from "@/lib/engine/segments";
import { articleIn, wordsForThing } from "@/lib/engine/strangers";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, tells } from "@/lib/engine/traits";
import { ouncesIn } from "@/lib/engine/units";
import { holds, isPoured } from "@/lib/engine/volumes";

/**
 * One thing asked for, read every sensible way and kept in the way that makes
 * the most sense: "12 thhn black 500" is 500 ft of twelve gauge, because twelve
 * of "thhn black 500" is nothing we know.
 */

/** Words taken from somewhere else in the request. */
export interface Loan {
  tokens: Token[];
  /** "the line above", "the heading": for the evidence. */
  from: string;
  /** How much of the confidence is left after borrowing. */
  trust: number;
}

export interface Piece {
  /** Every atom of it, the count and the price included. */
  ranges: Range[];
  reading: Reading;
  price: Price | null;
  /** Atoms that name the item. */
  item: Range[];
  tokens: Token[];
  ask: Ask;
  answer: Answer;
  loan: Loan | null;
  /** 0 to 100: how much sense this reading makes. */
  worth: number;
  /** Another number they wrote that could as well be the count. */
  rival: number | null;
}

/** Whether a piece says anything about goods, rather than only how many or how much. */
export const names = ({ ask }: Piece) => ask.words.some(({ role }) => role !== "support" && role !== "unknown");

/** Takes some atoms out of others. */
export function without(ranges: Range[], out: Range[]): Range[] {
  let left = ranges;
  for (const [from, to] of out) {
    left = left.flatMap(([a, b]): Range[] => {
      if (to <= a || from >= b) return [[a, b]];
      return [...(a < from ? [[a, from] as Range] : []), ...(to < b ? [[to, b] as Range] : [])];
    });
  }
  return left;
}

/**
 * "PO 4500 covers 100 ea RAC-192": with the number right behind the count, a
 * word in front of the count is no name for the goods.
 */
function spokenOf(words: Token[], { used, qty }: Reading): Token[] {
  const [count] = used;
  if (qty === null || !count) return words;
  const behind = words.find(({ at }) => at >= count[1]);
  if (behind?.kind !== "part" || behind.at - count[1] > 1) return words;
  return words.filter(({ at, kind }) => at > count[0] || kind !== "word");
}

const FORM = 0.4;
const SENSE = 0.6;
const TRIED = 6;
/** A form this plain that also leaves a good item needs no second opinion. */
const PLAIN = 90;
/** Nobody buys breakers by the foot. */
const WRONG_UNIT = 25;
/** The number of "yellow 77" belongs to a name of ours, and counts nothing. */
const FULL_NAME = 15;

/** Whether a reading counts with a number that stands in the name: 77 of "yellow". */
function countsWithName({ reading: { used } }: Piece, tokens: Token[], name: string): boolean {
  const count = tokens.find((token) => isCount(token) && used.some(([from, to]) => token.at >= from && token.at < to));
  return count !== undefined && (name.match(/(?<![\w./-])\d+(?![\w./-])/g) ?? []).some((number) => Number(number) === count.n);
}
/** A bare number in front of the goods is how many, and this is what a reading loses that makes it part of the name. */
const LEADING = 82;
const ROBBED = 25;

/** How surely "a" counts one. */
const HINT = 45;
/** Numbers that stand where a count would. */
const LIKELY = 60;
/** "4 octagon blank covers (25)": a count set apart like that leaves the 4 to be the size. */
const APART = 95;
/** And those that hardly can be anything else, though the item has a 25 in its description. */
const FIRM = 80;

/**
 * A second number that reads like a count and is no size of the item: the 10 of
 * "10 12 BR120". Next to a part number no size needs saying, so there any counts.
 */
function rivalOf({ reading, ask, answer }: Piece, readings: Reading[]): number | null {
  const own = [...reading.used, ...reading.aside];
  const said = (from: number) => ask.words.some(({ token }, i) => token.at === from && answer.match?.comparison.verdicts[i] === "matches" && ask.parts.length === 0);
  const rival = readings.find(({ qty, prior, unit, how, used }) =>
    qty !== null && qty !== reading.qty && prior >= LIKELY && (!unit || unit === "EA") && !how && used.every(([from, to]) => !own.some(([a, b]) => a < to && b > from) && ((prior >= FIRM && reading.prior < APART) || !said(from))));
  return reading.qty === null || reading.whole !== undefined ? null : (rival?.qty ?? null);
}

/** Words that start what the goods are for, where they go or who wants them. */
const ASIDE = new Set(["for", "para", "because", "since", "so", "if", "when", "where", "but"]);

/** "But I'd rather have the cogged one" goes on about the goods. */
const PREFERS = /^(?:rather|prefer|want|like|make|get|need)$/;

export class Weigher {
  constructor(
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    private readonly matcher: Matcher,
    private readonly claimed: (at: number) => boolean,
  ) {}

  private tokens(ranges: Range[]): Token[] {
    return ranges
      .flatMap(([from, to]) => this.reader.tokens(from, to))
      .filter((token) => token.kind !== "skip" && !this.claimed(token.at));
  }

  /**
   * Reads one thing asked for. `reading` is given when a table says which column
   * holds the count. `prose` drops the words around the item that only speak.
   */
  weigh(
    ranges: Range[],
    price: Price | null,
    { reading, loan = null, prose = false }: { reading?: Reading; loan?: Loan | null; prose?: boolean } = {},
  ): Piece {
    const all = this.tokens(ranges);
    const ruledOut = ruledOutIn(all, this.index);
    const tokens = all.filter((_, k) => !ruledOut.some(({ from, to }) => k >= from && k < to));
    const packs = [...packSizes(tokens), ...perPhrases(tokens), ...ruledOut.map(({ from, to }): Range => [all[from].at, all[to - 1].next])];
    const readings = reading ? [reading] : readingsOf(this.reader, tokens).slice(0, TRIED);
    let best: Piece | null = null;
    for (let option of readings) {
      if (best && best.worth >= option.prior * FORM + 100 * SENSE + (option.qty === null ? FULL_NAME : 0)) break;
      const taken = [...option.used, ...option.aside, ...packs.filter(([from, to]) => !option.used.some(([a, b]) => a < to && b > from))];
      const left = without(ranges, taken);
      const item = this.named(left, option, prose);
      const words = this.tokens(item);
      const ask = askOf(spokenOf(words, option), this.reader.atoms, this.index, loan?.tokens, this.tokens(left), ruledOut.flatMap(({ facts }) => facts), option.unit);
      const answer = this.matcher.answer(ask);
      if (answer.match && (option.holds !== undefined || ouncesIn(option.unit) !== null)) {
        const { item: { sku }, comparison } = answer.match;
        // "5 qt QO120" is a slip for "5 qty". Two of the two gallon tank are no four gallon tank.
        if (comparison.hit && (holds(sku) === null || !isPoured(sku))) option = { ...option, unit: null, holds: undefined };
        else if (!isPoured(sku)) continue;
      }
      // "5 cord reels 12/3": the word they count it by stands behind the name.
      const isByReel = answer.match?.item.sku.uom === "FT" && words.some(({ kind, unit }) => kind === "unit" && unit === "RL");
      if (isByReel && option.qty !== null && option.unit === null) option = { ...option, unit: "RL" };
      const misfit = answer.match && (!sells(answer.match.item.sku, option.unit) || (option.holds !== undefined && holds(answer.match.item.sku) === null)) ? WRONG_UNIT : 0;
      // "25 1900 boxes": a bare 25 is no item, whatever has 25 in its name. Nor is the 2 of "2 ladders".
      const figureOnly = ask.words.every(({ role }) => role === "number" || role === "unknown");
      const quality = figureOnly ? Math.min(answer.quality, 20) : answer.quality;
      // "2 thermostats" are two of them, though one of ours has 2H/2C on it. "2 wire romex" goes by that name.
      const { hit, alias } = answer.match?.comparison ?? {};
      const strange = ask.words.some(({ role }) => role === "unknown");
      const robbed = option.qty === null && readings[0].prior >= LEADING && (ask.hasNoun || strange) && !hit && !alias ? ROBBED : 0;
      const named: number = option.qty === null && best && alias && countsWithName(best, all, alias) ? FULL_NAME : 0;
      const worth = option.prior * FORM + quality * SENSE - misfit - robbed + named;
      if (!best || worth > best.worth) best = { ranges, reading: option, price, item, tokens: words, ask, answer, loan, worth, rival: null };
      if (option.prior >= PLAIN && quality >= 80 && !misfit) break;
    }
    return { ...best!, rival: rivalOf(best!, readings) };
  }

  /** A piece that says how it differs from an item we already have: "the fusible version of the same". */
  like(piece: Piece, item: Item): Piece | null {
    const answer = piece.ask.parts.length === 0 ? this.matcher.version(piece.ask, item) : null;
    return answer && { ...piece, answer };
  }

  /** The same piece with all the words for goods nobody here has heard of: "a pallet of ice melt". */
  unheardOf(piece: Piece, tokens: Token[]): Piece {
    const words = wordsForThing(tokens);
    if (piece.answer.match || words.length === 0) return piece;
    const article = piece.reading.qty === null ? articleIn(words) : null;
    const reading: Reading = article ? { ...NO_QUANTITY, qty: 1, prior: HINT, used: [[article.at, article.next]] } : piece.reading;
    const ranges = without([[words[0].at, words[words.length - 1].next]], reading.used);
    return { ...piece, reading, item: ranges, tokens: words };
  }

  /** Words that ask for something without saying what: "2 of these", "same as last time". */
  pointer(range: Range, reading: Reading): Piece {
    const ask = askOf([], this.reader.atoms, this.index);
    return { ranges: [range], reading, price: null, item: without([range], reading.used), tokens: [], ask, answer: this.matcher.answer(ask), loan: null, worth: 0, rival: null };
  }

  /** The stretch of words that names the item, without the talk around it. */
  private named(ranges: Range[], { used }: Reading, prose: boolean): Range[] {
    const tokens = this.tokens(ranges);
    const telling = (token: Token) => tells(token) || isCount(token) || token.kind === "unit" || (token.kind === "unknown" && !prose);
    let first = tokens.findIndex(telling);
    if (first < 0) first = tokens.findIndex((token) => token.kind === "unknown");
    if (first < 0) return [];
    let last = Math.max(first, tokens.findLastIndex(telling));
    // In a sentence, what comes after "for" is not what they want. Neither is a name in front of the count.
    if (prose) {
      const counted = used[0]?.[0] ?? -1;
      while (first > 0 && tokens[first - 1].kind === "unknown" && tokens[first - 1].next === tokens[first].at && tokens[first - 1].at > counted) first--;
      const goesOn = (k: number) => tokens[k].value === "but" && tokens.slice(k + 1, k + 6).some(({ value }) => PREFERS.test(value));
      const purpose = tokens.findIndex((token, k) => k > first && ASIDE.has(token.value) && !goesOn(k));
      if (purpose > first && tokens.slice(first, purpose).some(tells)) last = Math.min(last, tokens.findLastIndex((token, k) => k < purpose && telling(token)));
      if (tokens[last + 1]?.kind === "unknown" && tokens[last].kind === "word") last++;
    }
    const [from, to] = [tokens[first].at, tokens[last].next];
    return ranges.map(([a, b]): Range => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => a < b);
  }
}
