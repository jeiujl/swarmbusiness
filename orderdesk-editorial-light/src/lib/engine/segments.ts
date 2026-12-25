import type { CatalogIndex } from "@/lib/engine/book-index";
import { GROUPS } from "@/lib/engine/amounts";
import { CUE_START, cueIn, type Cue } from "@/lib/engine/changes";
import { pricesIn, type Price } from "@/lib/engine/prices";
import type { Stretch } from "@/lib/engine/stretches";
import { SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import type { Reader, Token } from "@/lib/engine/tokens";
import { disagree, isCount, namesGoods, tells } from "@/lib/engine/traits";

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
  counts: boolean;
  names: boolean;
  /** Null when the words around it neither ask for goods nor merely talk about them. */
  asked: boolean | null;
  /** It takes back or alters something said before. */
  cue: Cue | null;
  /** What stands before a colon and holds for everything after it. */
  heading: Token[];
  /** Position of the sentence in its stretch. */
  sentence: number;
}

const BREAKS = new Set([",", ";", "|", "\u2022", "&", "+", "and", "plus", "also", "then", "y", "ademas", "tambien"]);
const ABBREVIATED = new Set(
  `ea pc pcs pce qty no nos num ft in approx dia sq gal lb lbs oz amp amps v co inc st mr mrs ms dr jr sr ex etc vs w min max misc elec mech
  bldg sch ga hp ph temp conn cplg brkr blk wht grn str sol ins a p m x bx bxs rl rls cs pk pkg ctn cyl std reg req dept attn ave rd blvd tel
  ext cat mfg mfr equiv eq alum cu al galv ss od id wt`.split(/\s+/),
);
const QUANTITY_LABEL = /^(?:qty|quantity|cant|cantidad|count|price|size|color|part|item)$/;

/** Asks for goods. */
const ASKING =
  /\b(?:need(?:s|ed|ing)?|want(?:s|ed)?|(?:send|get|give|grab|ship|hook|set|bring|deliver) (?:me|us|over|out)?|quote|pric(?:e|es|ing)|order(?:ing)?|looking for|can (?:you|i|we)|could (?:you|i|we)|do you (?:have|stock|carry|got)|you (?:have|got) any|have any|add|pick(?:ing)? up|requir\w{1,3}|request(?:ing)?|replac\w{1,5}|please|pls|take|we'll need|run (?:me|us)|due|necesit\w{1,4}|ocup\w{1,3}|quiero|mandame|mande|favor|cotiz\w{1,5})\b/g;
/** Talks about goods that nobody is asking for. */
const TALKING =
  /\b(?:received|got (?:the|your|my|our)|arrived|showed up|never (?:came|showed|arrived|got)|(?:you|they|you guys) (?:sent|shipped|gave|delivered)|sent (?:me|us)|shipped (?:me|us)|wrong|return(?:ing|ed)?|send(?:ing)? back|rma|credit|refund|invoiced?|statement|charged|already (?:have|got|ordered|installed|bought)|have plenty|still have|still waiting|(?:we|i) (?:have|had|got) \d|on hand|on the truck|don't need|do not need|won't need|no longer|not needed|(?:ordered|bought|picked up|used|installed) (?:last|yesterday|on|in|\d|the|some)|tripp(?:ed|ing|s)|blew|burn(?:t|ed)|fried|failed|(?:is|are|was|were|went) (?:bad|shot|dead|out|toast)|work(?:s|ed) (?:great|fine|good|well)|(?:spec|cut|data|safety) ?sheets?|submittals?|manuals?|literature|warranty|tracking|copy of|ya no)\b/g;

function askedIn(text: string, before: boolean | null): boolean | null {
  const last = (pattern: RegExp) => [...text.matchAll(pattern)].at(-1)?.index ?? -1;
  const [asking, talking] = [last(ASKING), last(TALKING)];
  return asking < 0 && talking < 0 ? before : asking > talking;
}

/** Two part numbers that no single item answers to. */
const areDifferent = (a: Token, b: Token) => !a.hits.some((hit) => b.hits.some((other) => other.item === hit.item));

interface Segment {
  tokens: Token[];
  /** A price stands in it. */
  price: Price | null;
  /** The sentence ended before it. */
  opens: boolean;
}

export class Grouper {
  constructor(
    private readonly text: string,
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    private readonly claimed: (at: number) => boolean,
  ) {}

  groups({ from, to }: Stretch): Group[] {
    const groups: Group[] = [];
    let current: Group | null = null;
    let heading: Token[] = [];
    let asked: boolean | null = null;
    let sentence = 0;
    for (const segment of this.segments(from, to)) {
      if (segment.opens && groups.length > 0) {
        sentence++;
        current = null;
        asked = null;
        heading = [];
      }
      const colon = segment.tokens.findIndex((token, k) => token.value === ":" && k > 0 && !QUANTITY_LABEL.test(segment.tokens[k - 1].value));
      const before = segment.tokens.slice(0, Math.max(0, colon));
      let tokens = segment.tokens;
      if (colon > 0 && !before.some((token) => isCount(token) || token.kind === "part") && tokens.length > colon + 1) {
        // "Breakers: 12 QO120" and "Kitchen: 4 GFCI". What it is about helps, where it goes does not.
        heading = before.filter(tells);
        tokens = tokens.slice(colon + 1);
      }
      if (tokens.length > 0) asked = askedIn(this.text.slice(this.startOf(tokens[0].at), this.endOf(tokens[tokens.length - 1])), asked);
      const group = this.group(tokens, segment.price, asked, heading, sentence);
      if (current && !current.cue && !group.cue && this.belongs(current, group)) this.join(current, group);
      else groups.push((current = group));
    }
    return groups.filter((group) => group.tokens.length > 0);
  }

  private startOf = (at: number) => this.reader.atoms[at].start;
  private endOf = (token: Token) => this.reader.atoms[token.next - 1].end;

  private group(tokens: Token[], price: Price | null, asked: boolean | null, heading: Token[], sentence: number): Group {
    const ranges: Range[] = [];
    for (const { at, next } of tokens) {
      const last = ranges.at(-1);
      if (last?.[1] === at) last[1] = next;
      else ranges.push([at, next]);
    }
    const article = tokens.findIndex((token) => /^(?:a|an|another|una?|couple|few|some)$/.test(token.value));
    return {
      tokens, ranges, price, asked, heading, sentence,
      cue: tokens.length > 0 ? cueIn(this.text.slice(this.startOf(tokens[0].at), this.endOf(tokens[tokens.length - 1]))) : null,
      names: tokens.some((token) => namesGoods(token, this.index)),
      counts: tokens.some((token) => isCount(token) || token.unit === "FT") || (article >= 0 && tokens.slice(0, article).every((token) => !tells(token))),
    };
  }

  private join(group: Group, more: Group) {
    group.tokens.push(...more.tokens);
    group.ranges.push(...more.ranges);
    group.price ??= more.price;
    group.counts ||= more.counts;
    group.names ||= more.names;
    group.asked = more.asked ?? group.asked;
  }

  /** Whether some more words still speak of the same thing. */
  private belongs(group: Group, more: Group): boolean {
    const says = more.tokens.some(tells) || more.tokens.some((token) => token.kind === "unknown");
    if (!says) return true;
    if (!group.tokens.some((token) => tells(token) || isCount(token) || token.kind === "unknown")) return true;
    // "for 3 floors, 12 QO120 each floor"
    const grouping = (g: Group) => g.tokens.some((token, k) => isCount(token) && GROUPS.has(g.tokens[k + 1]?.value ?? "")) && !g.names;
    if (grouping(group) || grouping(more)) return true;
    if (disagree(group.tokens, more.tokens)) return false;
    if (group.names && more.names) {
      if (more.counts || group.tokens.some((a) => a.kind === "part" && more.tokens.some((b) => b.kind === "part" && areDifferent(a, b)))) return false;
      return sameNoun(group.tokens, more.tokens);
    }
    if (more.names) return !(group.counts && more.counts);
    if (more.counts && group.counts) {
      // "500 ft of 12 black, 2 rolls" is one line told twice.
      return group.tokens.some((token) => token.unit === "FT") && more.tokens.some((token) => token.unit !== null && token.unit !== "FT");
    }
    return more.tokens.some(tells);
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

  private segments(from: number, to: number): Segment[] {
    const { atoms } = this.reader;
    const all = this.reader.tokens(from, to);
    const prices = pricesIn(atoms, all, from, to);
    const segments: Segment[] = [{ tokens: [], price: null, opens: false }];
    let depth = 0;
    let [name, count, part] = [-1, -1, -1];
    const cut = (opens: boolean) => {
      const last = segments[segments.length - 1];
      if (last.tokens.length > 0 || last.price) segments.push({ tokens: [], price: null, opens });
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
      const stop = depth === 0 ? this.breaksAt(all, k) : null;
      if (stop) {
        cut(stop === "sentence");
        return;
      }
      const names = namesGoods(token, this.index);
      if (token.kind === "chat" && CUE_START.test(this.text.slice(this.startOf(token.at), this.startOf(token.at) + 24))) cut(false);
      if (depth === 0 && name >= 0) {
        const next = isCount(token) && count >= 0 && this.namesAhead(all, k);
        const trailing = names && count > name;
        const another = token.kind === "part" && part >= 0 && areDifferent(all[part], token);
        if (next || trailing || another) cut(false);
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

const sameNoun = (a: Token[], b: Token[]) => {
  const nouns = (tokens: Token[]) => tokens.filter((token) => token.kind === "word").flatMap((token) => token.means);
  const known = new Set(nouns(a));
  return known.size === 0 || nouns(b).some((noun) => known.has(noun));
};
