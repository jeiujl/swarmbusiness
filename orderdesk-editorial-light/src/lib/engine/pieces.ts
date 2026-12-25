import { packSizes, readingsOf, type Reading } from "@/lib/engine/amounts";
import { askOf, type Ask } from "@/lib/engine/ask";
import type { CatalogIndex } from "@/lib/engine/book-index";
import { sells } from "@/lib/engine/convert";
import type { Answer, Matcher } from "@/lib/engine/match";
import type { Price } from "@/lib/engine/prices";
import type { Range } from "@/lib/engine/segments";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, stated, tells } from "@/lib/engine/traits";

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
}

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

const FORM = 0.4;
const SENSE = 0.6;
const TRIED = 6;
/** A form this plain that also leaves a good item needs no second opinion. */
const PLAIN = 90;
/** Nobody buys breakers by the foot. */
const WRONG_UNIT = 25;

/** Words that start what the goods are for, where they go or who wants them. */
const ASIDE = new Set(["for", "para", "because", "since", "so", "if", "when", "where", "but"]);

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
    const tokens = this.tokens(ranges);
    const packs = packSizes(tokens);
    const readings = reading ? [reading] : readingsOf(this.reader, tokens).slice(0, TRIED);
    let best: Piece | null = null;
    for (const option of readings) {
      if (best && best.worth >= option.prior * FORM + 100 * SENSE) break;
      const taken = [...option.used, ...option.aside, ...packs.filter(([from, to]) => !option.used.some(([a, b]) => a < to && b > from))];
      const item = this.named(without(ranges, taken), option, prose);
      const words = this.tokens(item);
      const ask = askOf(words, this.reader.atoms, this.index, loan?.tokens);
      const answer = this.matcher.answer(ask);
      const misfit = answer.match && !sells(answer.match.item.sku, option.unit) ? WRONG_UNIT : 0;
      const worth = option.prior * FORM + answer.quality * SENSE - misfit;
      if (!best || worth > best.worth) best = { ranges, reading: option, price, item, tokens: words, ask, answer, loan, worth };
      if (option.prior >= PLAIN && answer.quality >= 80 && !misfit) break;
    }
    return best!;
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
      const purpose = tokens.findIndex((token, k) => k > first && ASIDE.has(token.value));
      if (purpose > first && tokens.slice(first, purpose).some(tells)) last = Math.min(last, tokens.findLastIndex((token, k) => k < purpose && telling(token)));
      if (tokens[last + 1]?.kind === "unknown" && tokens[last].kind === "word") last++;
    }
    const [from, to] = [tokens[first].at, tokens[last].next];
    return ranges.map(([a, b]): Range => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => a < b);
  }
}

/** Attributes some words state. */
const statedBy = (tokens: Token[]) => new Set(tokens.flatMap((token) => [...stated(token).keys()]));

/**
 * What one piece says that another leaves out: "10 couplings" after "10 3/4 emt
 * connectors" lacks the 3/4 and the EMT, and has a noun of its own.
 */
export function lentBy(giver: Piece, taker: Piece): Token[] {
  const own = statedBy(taker.tokens);
  const numbered = taker.tokens.some((token) => token.kind === "number");
  const lent: Token[] = [];
  for (const { token, role } of giver.ask.words) {
    if (role === "noun" && !taker.ask.hasNoun) lent.push(token);
    if (role === "feature" && !taker.tokens.some((other) => other.means.some((m) => token.means.includes(m)))) lent.push(token);
    if (role === "brand" && !taker.tokens.some((other) => other.kind === "brand")) lent.push(token);
    if (role === "fact" && ![...stated(token).keys()].some((name) => own.has(name))) lent.push(token);
    if (role === "number" && !numbered && ![...stated(token).keys()].some((name) => own.has(name))) lent.push(token);
  }
  return [...new Set(lent)];
}

/** What an item we already know says about the ones around it: "4 QO120 and 2 30 amps". */
export function lentByItem(giver: Piece, taker: Piece): Token[] {
  const item = giver.answer.match?.item;
  const [first] = giver.tokens;
  if (!item || !first) return [];
  const own = statedBy(taker.tokens);
  const make = (kind: Token["kind"], means: string[]): Token => ({ ...first, kind, means, value: "", hits: [], n: NaN });
  const facts = ["family", "material", "stranding"].flatMap((name) => {
    const value = item.sku.attrs[name as "family" | "material" | "stranding"];
    return value && !own.has(name) ? [make("fact", [`@${name}=${value}`])] : [];
  });
  return [...facts, ...(taker.ask.hasNoun ? [] : [make("word", [...item.nouns])])];
}
