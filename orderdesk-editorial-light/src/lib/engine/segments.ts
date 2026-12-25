import { GROUPS, isLeader, readingsOf } from "@/lib/engine/amounts";
import { moodOf } from "@/lib/engine/asking";
import type { CatalogIndex } from "@/lib/engine/book-index";
import { CUE_START, cueIn, type Cue } from "@/lib/engine/changes";
import { pricesIn, type Price } from "@/lib/engine/prices";
import type { Stretch } from "@/lib/engine/stretches";
import { SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import type { Reader, Token } from "@/lib/engine/tokens";
import { disagree, isCount, isNoun, namesGoods, tells } from "@/lib/engine/traits";

/**
 * Cuts a stretch into groups of words, one for each thing asked for. "12 QO120,
 * 6 QO130" is two. "1 contactor, 2 pole, 30 amp, 24v coil" is one.
 */

/** Atoms from one position up to another. */
export type Range = [from: number, to: number];

export interface Group {
  tokens: Token[];
  ranges: Range[];
  price: Price | null;
  /** How surely it says how many, 0 to 100. */
  counts: number;
  names: boolean;
  /** Null when the words around it neither ask for goods nor merely talk about them. */
  asked: boolean | null;
  /** It takes back or alters something said before. */
  cue: Cue | null;
  /** What stands before a colon and holds for everything after it. */
  heading: Token[];
  /** Position of the sentence in its stretch. */
  sentence: number;
  /** Nothing but a guess of ours parts it from the group before: no comma, no "and". */
  guessed: boolean;
}

/** From here on a number is a count, and not a stray figure. */
export const FIRM = 75;

const BREAKS = new Set([",", ";", "|", "\u2022", "&", "+", "and", "plus", "also", "then", "y", "ademas", "tambien"]);
/** A sentence that opens with one of these goes on asking. */
const GOES_ON = new Set(["and", "also", "plus", "then", "oh", "y", "tambien", "ademas", "+", "&"]);
const ABBREVIATED = new Set(
  `ea pc pcs pce qty no nos num ft in approx dia sq gal lb lbs oz amp amps v co inc st mr mrs ms dr jr sr ex etc vs w min max misc elec mech
  bldg sch ga hp ph temp conn cplg brkr blk wht grn str sol ins a p m x bx bxs rl rls cs pk pkg ctn cyl std reg req dept attn ave rd blvd tel
  ext cat mfg mfr equiv eq alum cu al galv ss od id wt`.split(/\s+/),
);
const QUANTITY_LABEL = /^(?:qty|quantity|cant|cantidad|count|price|size|color|part|item)$/;

/** Two part numbers that no single item answers to. */
const areDifferent = (a: Token, b: Token) => !a.hits.some((hit) => b.hits.some((other) => other.item === hit.item));

const speaks = (token: Token) => tells(token) || token.kind === "unknown";

/** "2 boxes", which says how many of whatever stands before it. */
const onlyCounts = (tokens: Token[]) =>
  tokens.some(isCount) && tokens.every((token) => isCount(token) || token.unit !== null || token.kind === "chat" || token.kind === "sign");

const goesOn = (token: Token) => isCount(token) || GOES_ON.has(token.value);

interface Segment {
  tokens: Token[];
  /** A price stands in it. */
  price: Price | null;
  /** The sentence ended before it. */
  opens: boolean;
  guessed: boolean;
}

export class Grouper {
  constructor(
    private readonly text: string,
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    private readonly claimed: (at: number) => boolean,
  ) {}

  /** `before` is the mood of the row above, which a row that starts with "and" or a count goes on in. */
  groups({ from, to }: Stretch, before: boolean | null = null): Group[] {
    const groups: Group[] = [];
    let current: Group | null = null;
    let heading: Token[] = [];
    let sentence = 0;
    const segments = this.segments(from, to);
    const [opening] = segments[0]?.tokens ?? [];
    let asked = opening && (goesOn(opening) || /^(?:a|an|some|the)$/.test(opening.value)) ? before : null;
    for (const segment of segments) {
      if (segment.opens && groups.length > 0) {
        sentence++;
        current = null;
        heading = [];
        // "I need 12 QO120. Also 4 QO130." asks twice. "I need a hand. The QO120 tripped." does not.
        const [first] = segment.tokens;
        if (!first || !goesOn(first)) asked = null;
      }
      const colon = segment.tokens.findIndex((token, k) => token.value === ":" && k > 0 && !QUANTITY_LABEL.test(segment.tokens[k - 1].value));
      const before = segment.tokens.slice(0, Math.max(0, colon));
      let tokens = segment.tokens;
      if (colon > 0 && !before.some((token) => isCount(token) || token.kind === "part") && tokens.length > colon + 1) {
        // "Breakers: 12 QO120" and "Kitchen: 4 GFCI". What it is about helps, where it goes does not.
        heading = before.filter(tells);
        tokens = tokens.slice(colon + 1);
      }
      asked = this.moodOf(tokens) ?? asked;
      const group = this.group(tokens, segment, asked, heading, sentence);
      if (current && !current.cue && !group.cue && this.belongs(current, group)) this.join(current, group);
      else groups.push((current = group));
    }
    this.settle(groups);
    return groups.filter((group) => group.tokens.length > 0);
  }

  /** "The 4 QO120 and 2 QO130 you sent are wrong": the end of a sentence holds for its start. */
  private settle(groups: Group[]) {
    for (let i = groups.length - 2; i >= 0; i--) {
      if (groups[i].sentence === groups[i + 1].sentence) groups[i].asked ??= groups[i + 1].asked;
    }
  }

  private startOf = (at: number) => this.reader.atoms[at].start;
  private endOf = (token: Token) => this.reader.atoms[token.next - 1].end;
  private written = (tokens: Token[]) => (tokens.length > 0 ? this.text.slice(this.startOf(tokens[0].at), this.endOf(tokens[tokens.length - 1])) : "");

  private moodOf(tokens: Token[]): boolean | null {
    if (tokens.length === 0) return null;
    const goods = tokens.find((token) => speaks(token) || isCount(token));
    return moodOf(this.written(tokens), goods ? this.startOf(goods.at) - this.startOf(tokens[0].at) : Infinity);
  }

  private group(tokens: Token[], { price, guessed }: Segment, asked: boolean | null, heading: Token[], sentence: number): Group {
    const ranges: Range[] = [];
    for (const { at, next } of tokens) {
      const last = ranges.at(-1);
      if (last?.[1] === at) last[1] = next;
      else ranges.push([at, next]);
    }
    return {
      tokens, ranges, price, asked, heading, sentence, guessed,
      cue: cueIn(this.written(tokens)),
      names: tokens.some((token) => namesGoods(token, this.index)),
      counts: this.countIn(tokens),
    };
  }

  private countIn(tokens: Token[]): number {
    const [likeliest] = readingsOf(this.reader, tokens).filter(({ qty, vague }) => qty !== null || vague !== null);
    return likeliest?.prior ?? 0;
  }

  private join(group: Group, more: Group) {
    group.tokens.push(...more.tokens);
    group.ranges.push(...more.ranges);
    group.price ??= more.price;
    group.counts = Math.max(group.counts, more.counts);
    group.names ||= more.names;
    group.asked = more.asked ?? group.asked;
  }

  /** Whether some more words still speak of the same thing. */
  private belongs(group: Group, more: Group): boolean {
    // "45/5 round caps, 8 of them": a count and nothing else goes with what stands before it.
    // "I need 40 breakers and 12 rolls" counts two things.
    const twice = group.counts >= FIRM && more.counts >= FIRM && more.tokens.some((token) => token.unit !== null && token.unit !== "EA");
    const lengths = [group, more].filter(({ tokens }) => tokens.some((token) => token.unit === "FT")).length;
    if (!more.tokens.some(speaks)) return !twice || lengths === 1;
    if (!group.tokens.some((token) => speaks(token) || isCount(token))) return true;
    // "for 3 floors, 12 QO120 each floor"
    const grouping = (g: Group) => g.tokens.some((token, k) => isCount(token) && GROUPS.has(g.tokens[k + 1]?.value ?? "")) && !g.names;
    if (grouping(group) || grouping(more)) return true;
    const [first, then] = [group.counts >= FIRM, more.counts >= FIRM];
    if (!first && group.names && onlyCounts(more.tokens)) return true;
    if (disagree(group.tokens, more.tokens)) return false;
    if (group.names && more.names) {
      if (group.tokens.some((a) => a.kind === "part" && more.tokens.some((b) => b.kind === "part" && areDifferent(a, b)))) return false;
      // "Contactor, 9 A, 120 V coil, Schneider LC1D09G7, 4": the number says which one.
      if (!first && this.isPartOf(group.tokens, more.tokens)) return true;
      return more.counts === 0 && this.sameThing(group.tokens, more.tokens);
    }
    if (first && then) {
      // "500 ft of 12 black, 2 rolls" is one line told twice.
      return group.tokens.some((token) => token.unit === "FT") && more.tokens.some((token) => token.unit !== null && token.unit !== "FT");
    }
    return more.names || more.tokens.some(tells);
  }

  private nounsIn(tokens: Token[]): string[] {
    return tokens.filter((token) => token.kind === "word" && isNoun(token, this.index)).flatMap((token) => token.means);
  }

  /** "20 x 25 x 2, MERV 8" and "S55, mogul base" go on about one thing. "QO120, wire nuts" do not. */
  private sameThing(group: Token[], more: Token[]): boolean {
    const [known, others] = [new Set(this.nounsIn(group)), this.nounsIn(more)];
    return known.size === 0 || others.length === 0 || others.some((noun) => known.has(noun));
  }

  /** Whether a part number in `more` is one of the things `group` names. */
  private isPartOf(group: Token[], more: Token[]): boolean {
    const nouns = this.nounsIn(group);
    if (nouns.length === 0 || group.some((token) => token.kind === "part")) return false;
    return more.some((token) => token.kind === "part" && token.hits.some(({ item }) => nouns.some((noun) => this.index.items[item].names.has(noun))));
  }

  private breaksAt(tokens: Token[], k: number): "piece" | "sentence" | null {
    const { atoms } = this.reader;
    const token = tokens[k];
    if (token.kind !== "sign" && token.kind !== "chat") return null;
    if (BREAKS.has(token.value)) return "piece";
    const after: Atom | undefined = atoms[token.next];
    const apart = !after || after.gap >= SPACED;
    if (token.value === "/") return apart && atoms[token.at].gap >= SPACED ? "piece" : null;
    if (token.value === "?" || token.value === "!") return "sentence";
    if (token.value !== "." || !apart || atoms[token.at].gap > TOUCHING) return null;
    const abbreviated = ABBREVIATED.has(atoms[token.at - 1]?.text ?? "");
    const capital = after !== undefined && /[A-Z]/.test(this.reader.raw[after.start]);
    return !abbreviated || (capital && after.gap > SPACED) ? "sentence" : null;
  }

  /** "Contactor, 9A, 120V coil, LC1D09G7 .. 4": dots that lead to a count make the whole row one line. */
  private isLed(tokens: Token[]): boolean {
    const said = tokens.filter((token) => token.kind !== "skip" && !this.claimed(token.at));
    const leaders = said.filter((token) => isLeader(token.value));
    const at = said.indexOf(leaders[0]);
    return leaders.length === 1 && at > 0 && isCount(said[at + 1] ?? said[at]) && !said.slice(at + 2).some(speaks);
  }

  private segments(from: number, to: number): Segment[] {
    const { atoms } = this.reader;
    const all = this.reader.tokens(from, to);
    const prices = pricesIn(atoms, all, from, to);
    const whole = this.isLed(all);
    const segments: Segment[] = [{ tokens: [], price: null, opens: false, guessed: false }];
    let depth = 0;
    let [name, count, part] = [-1, -1, -1];
    const cut = (opens: boolean, guessed = false) => {
      const last = segments[segments.length - 1];
      if (last.tokens.length > 0 || last.price) segments.push({ tokens: [], price: null, opens, guessed });
      else last.opens ||= opens;
      depth = 0;
      name = count = part = -1;
    };
    all.forEach((token, k) => {
      const price = prices.find(({ used }) => token.at < used[1] && token.next > used[0]);
      if (price) {
        segments[segments.length - 1].price ??= price;
        return;
      }
      if (this.claimed(token.at) || token.kind === "skip") return;
      if (token.value === "(") depth++;
      if (token.value === ")") depth = Math.max(0, depth - 1);
      const stop = depth === 0 && !whole ? this.breaksAt(all, k) : null;
      if (stop) {
        cut(stop === "sentence");
        return;
      }
      const names = namesGoods(token, this.index);
      if (token.kind === "chat" && CUE_START.test(this.text.slice(this.startOf(token.at), this.startOf(token.at) + 24))) cut(false);
      if (depth === 0 && !whole && name >= 0) {
        const next = isCount(token) && count >= 0 && this.namesAhead(all, k);
        const trailing = names && count > name;
        const another = token.kind === "part" && part >= 0 && areDifferent(all[part], token);
        if (next || trailing || another) cut(false, true);
      }
      segments[segments.length - 1].tokens.push(token);
      if (names) name = k;
      if (token.kind === "part") part = k;
      if (isCount(token)) count = k;
    });
    return segments.filter((segment) => segment.tokens.length > 0 || segment.price);
  }

  /** Whether a number starts another item: what follows it names goods before the next number comes. */
  private namesAhead(tokens: Token[], k: number): boolean {
    for (let j = k + 1; j < tokens.length; j++) {
      if (namesGoods(tokens[j], this.index)) return true;
      if (this.breaksAt(tokens, j)) return false;
      // "2 12 thhn"
      if (isCount(tokens[j]) && !(j === k + 1 && tokens[k].n < 100)) return false;
    }
    return false;
  }
}
