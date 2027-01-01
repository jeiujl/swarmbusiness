import { groupAt, GROUPS, isLeader, isPortion, isSupply, LONGEST_ASK, packSizes, readingsOf } from "@/lib/engine/amounts";
import { isDetail } from "@/lib/engine/ask";
import { asideIn, LEADS_ASIDE, LONGEST_ASIDE, OPENS_ASIDE } from "@/lib/engine/asides";
import { hasItsOwn, HINTED, moodOf, onlyGaveUp, speaksOfTheShop } from "@/lib/engine/asking";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { CUE_START, cueIn, SAYS_SHOULD, type Cue } from "@/lib/engine/changes";
import { countsBefore, countsPlainly } from "@/lib/engine/strangers";
import { NO_GOODS, startsTakingBack } from "@/lib/engine/taking-back";
import { isSize } from "@/lib/engine/numbers";
import { pricedAt } from "@/lib/engine/price-breaks";
import { pricesIn, type Price } from "@/lib/engine/prices";
import { moreIn } from "@/lib/engine/multiples";
import { numberIn, onlyRulesOut, ruledOutIn } from "@/lib/engine/ruled-out";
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
  /** "With" stands in front of it: "boxes with blank covers". */
  along: boolean;
  /** "And" or "also" does. */
  more: boolean;
  /** "Same count in the 50 amp" is 1, "half that in the 60" is a half: how much of the count before it. */
  echo: number | null;
  /** Cut off the words before it, because it speaks of something else. */
  stranger?: boolean;
  /** "And so is the range outlet": another thing than the one before it. */
  another: boolean;
  /** "Not the QO230": a line that has it goes, and nothing is left open when none does. */
  denies: boolean;
}

/** From here on a number is a count, and not a stray figure. */
export const FIRM = 75;

const BREAKS = new Set([",", ";", "|", "\u2022", "&", "+", "and", "n", "plus", "also", "then", "y", "ademas", "tambien"]);
const shapeOf = ({ value }: Token) => value.toLowerCase().replace(/[a-z]/g, "a").replace(/\d/g, "9");
/** "A48 and B52": a number built like the one before it is the next thing, though it is none of ours. */
export const isNextNumber = (before: Token[], after: Token[]): boolean =>
  after.some((b) => b.kind === "code" && before.some((a) => a.kind === "part" && shapeOf(a) === shapeOf(b)));
const isArticle = ({ value }: Token) => /^(?:a|an|another|una?)$/.test(value);
/** A sentence that opens with one of these goes on asking. */
export const GOES_ON = new Set(["and", "n", "also", "plus", "then", "oh", "y", "tambien", "ademas", "+", "&"]);
const ABBREVIATED = new Set(
  `ea pc pcs pce qty no nos num ft in approx dia sq gal lb lbs oz amp amps v co inc st mr mrs ms dr jr sr ex etc vs w min max misc elec mech
  bldg sch ga hp ph temp conn cplg brkr blk wht grn str sol ins a p m x bx bxs rl rls cs pk pkg ctn cyl std reg req dept attn ave rd blvd tel
  ext cat mfg mfr equiv eq alum cu al galv ss od id wt`.split(/\s+/),
);
/** Words that open a sentence, and that no goods start with. */
const OPENS = /^(?:can|could|would|will|do|does|is|are|if|i|i'll|i'm|we|we'll|we're|you|he|she|they|it|it's|that|this|these|those|there|please|pls|plz|need|send|get|let|also|and|but|or|so|just|thanks|thank|when|what|where|which|who|how|any)$/;
/** "C240A 24v. what's the price on a t6 pro?" */
const ASKS_NEXT = /^(?:what|what's|whats|how|how's|do|does|can|could|would|will|also|please|pls|any)$/;
/** Words that start to ask in the middle of a sentence nobody put a period in. */
const STARTS_ASKING = new Set(["need", "needs", "needing", "want", "wants", "gimme", "necesito", "necesitamos", "ocupo", "ocupamos"]);
/** "Returns: 2 QO120", "Items going back -" and "We have:" over a list: goods that go back or are there. */
const HEADS_OTHERS = /^(?:(?:please|pls) )?(?:(?:the |these |this )?(?:items?|parts?|materials?|stuff|things?|following|these|this)(?: (?:is|are))? )?(?:(?:for|to|we are|we're|i am|i'm) )?(?:be )?(?:returns?|returned|returning|return (?:these|this|items?|parts?|materials?)|go(?:ing)? back|send(?:ing)? back|(?:(?:we|i) )?(?:(?:already|still) )?have(?: already)?|(?:already )?(?:on hand|in stock|on site)(?: already)?|credits?(?: (?:these|this|for))?|rma)(?: ?(?::|-{1,2}))?$/;
export const headsOthers = (text: string): boolean => HEADS_OTHERS.test(text);
/** "Last time we got 50 QO120, this time 12": the count of now takes the place of the one before. */
export const NOW = /^(?:now|this time) \d/;
/** What is there already, next to what they want. */
const HAS_SOME = /\b(?:have|has|got|on hand|in stock|left|on the (?:truck|van|shelf))\b/;
/** How far back the same words may stand in "truck 3 needs 4 and truck 5 needs 2". */
const LOOK_BACK = 12;
/** "Don't need 4 HOM120" does not ask. */
const REFUSED = /\b(?:not|never|no longer|no|don'?t|doesn'?t|didn'?t|won'?t) (?:really |even )?$/;
const QUANTITY_LABEL = /^(?:qty|quantity|cant|cantidad|count|price|size|color|part|item)$/;

/**
 * "QO120, qty 4 2 QO230", "QO120: 4 QO230: 2", "QO120 4 ea (2) QO230": where every
 * part number of a sentence has one count, the next item starts where the next pair
 * does, whatever stands between the two. Positions where that is, given only the
 * part numbers and counts that say something of what they want.
 */
function pairStarts(tokens: Token[], isSaid: (token: Token, k: number) => boolean, breakAt: (k: number) => "piece" | "sentence" | null): Set<number> {
  const starts = new Set<number>();
  let found: number[] = [];
  const settle = () => {
    const pairs = found.filter((_, i) => i % 2 === 0).map((k, i) => [k, found[2 * i + 1]] as const);
    const isPair = ([a, b]: readonly [number, number | undefined]) => b !== undefined && (tokens[a].kind === "part") !== (tokens[b].kind === "part");
    if (pairs.length > 1 && pairs.every(isPair)) {
      for (const [i, [k]] of pairs.entries()) {
        const lead = tokens[k - 1]?.value;
        // "4 QO120 or 4 BR120", "QO120 (or 2 QO230)": what follows is no next item, or only a remark.
        if (/^(?:or|o)$/.test(lead)) return;
        // A comma says best where the next one starts: "CH230 x 2, GE THQL2150 x 1".
        if (i === 0 || tokens.slice(pairs[i - 1][1]! + 1, k).some((_, j) => breakAt(pairs[i - 1][1]! + 1 + j))) continue;
        const isBare = lead === "(" && tokens.slice(k + 1, k + 3).some(({ value }) => value === ")");
        let start = isBare || /^(?:qty|quantity|cant)$/.test(lead) ? k - 1 : k;
        while (tokens[start - 1]?.kind === "brand") start--;
        starts.add(start);
      }
    }
  };
  for (const [k, token] of tokens.entries()) {
    if (breakAt(k) === "sentence") {
      settle();
      found = [];
    } else if (isSaid(token, k)) found.push(k);
  }
  settle();
  return starts;
}

/** Two part numbers that no single item answers to. */
const areDifferent = (a: Token, b: Token) => !a.hits.some((hit) => b.hits.some((other) => other.item === hit.item));

const speaks = (token: Token) => tells(token) || token.kind === "unknown";

/** "2 boxes", which says how many of whatever stands before it. */
const onlyCounts = (tokens: Token[]) =>
  tokens.some(isCount) && tokens.every((token) => isCount(token) || token.unit !== null || token.kind === "chat" || token.kind === "sign");

const goesOn = (token: Token) => isCount(token) || GOES_ON.has(token.value);

const CONDUIT = new Set(["@material=EMT", "@material=PVC", "@material=RMC", "@material=IMC", "flex", "liquidtight"]);

/** "20 sticks half inch emt", "10 3/4 pvc": conduit needs no noun to be what is asked for. */
const isRunOf = ([count, ...rest]: Token[]) =>
  count !== undefined && rest.some(({ means }) => means.some((m) => CONDUIT.has(m))) && !rest.some((token) => token.kind === "part");

/** Small words that may stand around a count that has a sentence to itself: "Need one.", "Qty two please." */
const AROUND_A_COUNT = new Set(
  "qty quantity cant cantidad i we i'll we'll need needs want would like will take get send give me us just only please pls x of them these those each ea total for now thanks".split(" "),
);
const isJustACount = (tokens: Token[]) => onlyCounts(tokens) && tokens.every((token) => token.kind !== "chat" || AROUND_A_COUNT.has(token.value));

/** "96 tubes, 4 ft, 4000k": how long each of them is, and not how much they want. */
function isHowLong(tokens: Token[]): boolean {
  const at = tokens.findIndex((token) => token.unit === "FT");
  return at >= 0 && tokens[at].n <= 20 && tokens[at + 1]?.value !== "of" && !tokens.some((token) => isCount(token) || token.means.some((m) => CONDUIT.has(m)));
}

/** "Smoke detectors, the wired kind with battery backup": says which ones. */
const saysWhich = ([first, ...rest]: Token[]) => first?.value === "the" && rest.some(({ value }) => /^(?:kind|type|style|version|sort|ones?)$/.test(value));

/** "(we used 40 last month)": where a remark in brackets ends, or -1 when they hold more about the goods. */
function remarkEnd(tokens: Token[], k: number): number {
  const length = tokens.slice(k, k + 14).findIndex(({ value }) => value === ")");
  const inside = tokens.slice(k + 1, k + length);
  if (length < 0 || inside.some(({ kind }) => kind === "part" || kind === "word")) return -1;
  return /^(?:we|i|they|you|he|she) (?:\w{1,12} )?(?:used|had|have|bought|ordered|got|took|sent|paid|said|asked)\b/.test(inside.map(({ value }) => value).join(" ")) ? k + length : -1;
}

/** The three of "4 for each of the three panels". */
const isOfEach = (tokens: Token[], k: number) => /\b(?:each|every|per|cada|por)(?: (?:of|the|these|those|our|my|all))*$/.test(tokens.slice(Math.max(0, k - 4), k).map(({ value }) => value).join(" "));

/** "3/4 90s": a size with a bend behind it is an elbow. */
const isBend = (tokens: Token[]) =>
  tokens.some((token, k) => k > 0 && token.kind === "number" && token.means.includes("elbow") && tokens[k - 1].kind === "number" && isSize(tokens[k - 1].value));

/** "Same in B60", "same count in the 40 amp", "twice that in black". */
const SAME = /^(?:the )?(?:same|ditto|(half|twice|double))(?: (?:count|qty|quantity|amount|number|thing|again|that|that many|as many|the count))?(?: also| too)? (?:in|of|for|on|with) (?:the )?/;
const SHARE: Record<string, number> = { half: 0.5, twice: 2, double: 2 };

/** Nobody needs this many words for one item. Past it a new one starts, so that a page of commas is read as fast as any other. */
const ENOUGH = 150;

/** The items asked for further up, looked up only where somebody takes something back. */
type Ordered = () => ReadonlySet<Item>;
const NOTHING: ReadonlySet<Item> = new Set();

interface Segment {
  tokens: Token[];
  /** "Also", "and" or "plus" stood in front of it. */
  more: boolean;
  /** A price stands in it. */
  price: Price | null;
  /** The sentence ended before it. */
  opens: boolean;
  guessed: boolean;
  along: boolean;
  echo: number | null;
  denies: boolean;
}

/** These take back what the words before them were about, and ask for nothing. */
const TAKES_BACK = new Set<Cue | null>(["remove", "cancel", "other", "aside", "rest"]);

const newSegment = (opens: boolean, guessed: boolean): Segment => ({ tokens: [], more: false, price: null, opens, guessed, along: false, echo: null, denies: false });

export class Grouper {
  constructor(
    private readonly text: string,
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    private readonly claimed: (at: number) => boolean,
  ) {}

  /**
   * `before` is the mood of the row above, which a row that starts with "and" or
   * a count goes on in, and `ordered` holds the items asked for further up.
   */
  groups({ from, to, prose }: Stretch, before: boolean | null = null, ordered: Ordered = () => NOTHING): Group[] {
    const groups: Group[] = [];
    let current: Group | null = null;
    let heading: Token[] = [];
    let sentence = 0;
    const segments = this.segments(from, to, prose, ordered);
    const [opening] = segments[0]?.tokens ?? [];
    let asked = opening && (goesOn(opening) || /^(?:a|an|some|the)$/.test(opening.value)) ? before : null;
    for (const segment of segments) {
      const last = groups.at(-1);
      // "30 amp, non fused, outdoor. Qty two."
      const counts = last !== undefined && last.names && last.counts < FIRM && isJustACount(segment.tokens);
      // "4 20 amp QO. Not the AFCI kind." goes on about the same goods.
      const rulesOut = last !== undefined && !segment.denies && last.tokens.some(tells) && onlyRulesOut(segment.tokens, this.index);
      if (rulesOut && last) {
        this.join(last, this.group(segment.tokens, segment, last.asked, [], last.sentence));
        continue;
      }
      if (segment.opens && last && !counts) {
        sentence++;
        current = null;
        heading = [];
        // "I need 12 QO120. Also 4 QO130." asks twice. "I need a hand. The QO120 tripped." does not.
        // And after "the unit is dead." a count starts the list.
        const [first] = segment.tokens;
        if (!first || !(segment.more || goesOn(first)) || (asked === false && isCount(first))) asked = null;
      }
      const colon = segment.tokens.findIndex((token, k) => token.value === ":" && k > 0 && !QUANTITY_LABEL.test(segment.tokens[k - 1].value));
      const before = segment.tokens.slice(0, Math.max(0, colon));
      let tokens = segment.tokens;
      // "Order 1: 5 boxes 74B"
      const isLabel = before.length === 2 && /^(?:order|po|release|list|van|truck|job|lot|phase|building|bldg|unit|site)$/.test(before[0].value) && isCount(before[1]);
      if (colon > 0 && (isLabel || !before.some((token) => isCount(token) || token.kind === "part")) && tokens.length > colon + 1) {
        const rest = tokens.slice(colon + 1);
        // "12/2 NM: 6 rolls" names it first and counts it after.
        if (!rest.some(speaks)) tokens = [...before, ...rest];
        else {
          // "Breakers: 12 QO120" and "Kitchen: 4 GFCI". What it is about helps, where it goes does not.
          heading = before.filter(tells);
          tokens = rest;
        }
      }
      const mood = this.moodOf(tokens, last?.sentence === sentence ? last : null) ?? (tokens !== segment.tokens && HEADS_OTHERS.test(this.written(before)) ? false : null);
      // "4 QO120 for the panel. Also a 40 amp two pole."
      const isOneMore = mood === null && asked === null && segment.more && last?.asked === null && last.counts >= FIRM && tokens[0] !== undefined && isArticle(tokens[0]);
      const group = this.group(tokens, segment, isOneMore || (mood ?? asked), heading, sentence);
      // "Correction: 14 BR120"
      group.cue ??= tokens === segment.tokens ? null : this.cueOf(segment.tokens);
      const led = groups.at(-1);
      const isBehind = led !== undefined && TAKES_BACK.has(led.cue) && led.sentence === sentence;
      // "Scratch the QO230 and the HOM250", "the 230 and the 250": the second goes as well.
      const isTheOne = tokens.length > 1 && /^(?:the|those|my|los|las|el|la)$/.test(tokens[0].value);
      const isMeant = group.names ? group.counts < FIRM || isTheOne : isTheOne && tokens.length === 2 && tokens[1].kind === "number" && tokens[1].n > 9;
      if (isBehind && led.cue === "remove" && !group.cue && mood === null && isMeant) group.cue = "remove";
      // "4 QO120, don't need the wire nuts, we have plenty": neither those words nor why speak of the breakers.
      if (!TAKES_BACK.has(group.cue) && (!isBehind || group.names)) asked = group.asked === false && onlyGaveUp(this.written(tokens)) ? null : group.asked;
      else if (!group.cue) group.asked = asked;
      if (current && !current.cue && !group.cue && current.tokens.length < LONGEST_ASK && !this.isOfItsOwn(group) && this.belongs(current, group)) this.join(current, group);
      else groups.push((current = group));
    }
    this.settle(groups);
    return groups.filter((group) => group.tokens.length > 0);
  }

  /** "The 4 QO120 and 2 QO130 you sent are wrong": the end of a sentence holds for its start. */
  private settle(groups: Group[]) {
    for (let i = groups.length - 2; i >= 0; i--) {
      const [group, next] = [groups[i], groups[i + 1]];
      // "10 A48, the pump is down": what has no count of its own says why, unless an "and" ties the two.
      const isWhy = next.asked === false && group.counts >= HINTED && next.counts < HINTED && !next.more;
      if (group.sentence === next.sentence && !isWhy && !TAKES_BACK.has(next.cue) && !this.isOfItsOwn(next)) group.asked ??= next.asked;
    }
  }

  /** "4 QO120, already have wire", "got the invoice": what stands in front of something is about that alone. */
  private isOfItsOwn({ tokens, asked }: Group): boolean {
    const goods = tokens.findIndex((token) => speaks(token) || isCount(token) || NO_GOODS.test(token.value));
    return asked === false && ((goods > 0 && moodOf(this.written(tokens.slice(0, goods)), { item: Infinity, wanted: false, before: false }) === false) || hasItsOwn(this.written(tokens)));
  }

  private startOf = (at: number) => this.reader.atoms[at].start;
  private endOf = (token: Token) => this.reader.atoms[token.next - 1].end;
  private written = (tokens: Token[]) => (tokens.length > 0 ? this.text.slice(this.startOf(tokens[0].at), this.endOf(tokens[tokens.length - 1])) : "");

  private cueOf(tokens: Token[]): Cue | null {
    if (tokens.length === 0) return null;
    const isGoods = (token: Token, start: number, end: number) => {
      const at = this.startOf(token.at);
      // "Kill the 230": a number may be all they call it by.
      return at >= start && at < end && (speaks(token) || (token.kind === "number" && token.n > 9)) && !NO_GOODS.test(token.value);
    };
    const text = this.withoutRuledOut(tokens);
    return cueIn(text, this.startOf(tokens[0].at), this.endOf(tokens[tokens.length - 1]), ({ object, end }) => tokens.some((token) => isGoods(token, object, end)));
  }

  /** `last` is what the same sentence spoke of before these words. */
  private moodOf(tokens: Token[], last: Group | null): boolean | null {
    if (tokens.length === 0) return null;
    const written = this.written(tokens);
    if (!/[a-z]/.test(written)) return null;
    // "3 D222N @ 210.00 ea, in stock" heads nothing.
    if (!last && HEADS_OTHERS.test(written)) return false;
    if (NOW.test(written)) return true;
    if (speaksOfTheShop(written)) return null;
    const goods = tokens.find((token) => speaks(token) || isCount(token));
    // "A 30 amp disconnect" is wanted as well.
    const isWanted = (counts: number, asked: boolean | null) => counts >= HINTED || asked === true;
    if (!goods) return moodOf(this.wanted(tokens), { item: Infinity, wanted: last !== null && last.asked !== false && (last.names || last.tokens.some(speaks)) && isWanted(last.counts, last.asked), before: last !== null });
    return moodOf(this.wanted(tokens), { item: this.startOf(goods.at) - this.startOf(tokens[0].at), wanted: isWanted(this.countIn(tokens), last?.asked ?? null), before: false });
  }

  /** The text without what some words of it rule out: "4 QO120, I don't want the arc fault ones" still wants four. */
  private withoutRuledOut(tokens: Token[]): string {
    return ruledOutIn(tokens, this.index).reduce((text, { from, to }) => {
      const [a, b] = [this.startOf(tokens[from].at), this.endOf(tokens[to - 1])];
      return text.slice(0, a) + " ".repeat(b - a) + text.slice(b);
    }, this.text);
  }

  private wanted = (tokens: Token[]) =>
    tokens.length > 0 ? this.withoutRuledOut(tokens).slice(this.startOf(tokens[0].at), this.endOf(tokens[tokens.length - 1])) : "";

  private group(tokens: Token[], { price, guessed, along, more, echo, denies }: Segment, asked: boolean | null, heading: Token[], sentence: number): Group {
    const ranges: Range[] = [];
    for (const { at, next } of tokens) {
      const last = ranges.at(-1);
      if (last?.[1] === at) last[1] = next;
      else ranges.push([at, next]);
    }
    return {
      tokens, ranges, price, asked, heading, sentence, guessed, along, more, echo,
      another: /^so (?:is|are|was|were|did)$/.test(tokens.slice(0, 2).map(({ value }) => value).join(" ")),
      cue: denies ? "remove" : this.cueOf(tokens),
      denies,
      names: isBend(tokens) || tokens.some((token) => namesGoods(token, this.index)),
      counts: this.countIn(tokens),
    };
  }

  /** Two groups out of one, cut in front of a token. The price goes with the words it stands behind. */
  part(group: Group, k: number): [Group, Group] {
    const { asked, heading, sentence, price } = group;
    const [first, second] = [group.tokens.slice(0, k), group.tokens.slice(k)];
    const isLater = price !== null && price.used[0] > second[0].at;
    const { cue, guessed, along, echo } = group;
    return [
      { ...this.group(first, { ...newSegment(false, guessed), along, echo, price: isLater ? null : price }, asked, heading, sentence), cue },
      { ...this.group(second, { ...newSegment(false, true), price: isLater ? price : null }, asked, heading, sentence), stranger: true },
    ];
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
    // "Need 6 QO120, 2 on hand" still needs them.
    const onlyHas = more.asked === false && !more.names && group.names && group.counts >= FIRM && HAS_SOME.test(this.written(more.tokens));
    if (!onlyHas) group.asked = more.asked ?? group.asked;
  }

  /** Whether some more words still speak of the same thing. */
  private belongs(group: Group, more: Group): boolean {
    // "Do you have exit signs w battery backup? Need 3"
    if (group.names && group.counts < FIRM && isDetail(more.tokens[0], more.tokens[1])) return true;
    // Whether these are two things is settled once both have been matched.
    if (more.along || more.echo !== null || group.tokens.length > ENOUGH || isNextNumber(group.tokens, more.tokens) || moreIn(more.tokens) !== null) return false;
    // "2 for the shop and 4 for the van QO120": one thing, counted for each place.
    if (!group.names && group.sentence === more.sentence && isPortion(this.reader, more.tokens) && isPortion(this.reader, group.tokens)) return true;
    // "45/5 round caps, 8 of them": a count and nothing else goes with what stands before it.
    // "I need 40 breakers and 12 rolls" counts two things.
    const twice = group.counts >= FIRM && more.counts >= FIRM && more.tokens.some((token) => token.unit !== null && token.unit !== "EA");
    const lengths = [group, more].filter(({ tokens }) => tokens.some((token) => token.unit === "FT")).length;
    // "The 50 amp is fried and so is the range outlet": two things went.
    if (more.another) return false;
    if (group.names && group.counts < FIRM && countsBefore(more.tokens)) return true;
    // "4 QO120 and a door closer": nothing in it is a word of the trade, and it is another thing.
    if (group.names && countsPlainly(more.tokens)) return false;
    if (!more.tokens.some(speaks)) return !twice || lengths === 1;
    if (!group.tokens.some((token) => speaks(token) || isCount(token))) return true;
    if (group.names && saysWhich(more.tokens)) return true;
    // "a taco 007, a 30 extrol": an article counts as well as a figure does.
    if (group.tokens.some(speaks) && isArticle(more.tokens[0])) return false;
    // "a goodman condenser and 10 QO120": in front of the first thing, too.
    if (more.names && more.counts >= FIRM && group.tokens.some((token, k) => isArticle(token) && speaks(group.tokens[k + 1] ?? token))) return false;
    // "for 3 floors, 12 QO120 each floor"
    const grouping = (g: Group) => g.tokens.some((token, k) => isCount(token) && GROUPS.has(g.tokens[k + 1]?.value ?? "")) && !g.names;
    if (grouping(group) || grouping(more)) return true;
    const [first, then] = [group.counts >= FIRM, more.counts >= FIRM];
    if (!first && group.names && onlyCounts(more.tokens)) return true;
    // "HOM120 at 4.55 and romex for 91": each has its price.
    if (group.price && more.price && group.names && more.names) return false;
    if (disagree(group.tokens, more.tokens)) return false;
    if (group.names && more.names) {
      if (group.tokens.some((a) => a.kind === "part" && more.tokens.some((b) => b.kind === "part" && areDifferent(a, b)))) return false;
      // "Contactor, 9 A, 120 V coil, Schneider LC1D09G7, 4": the number says which one.
      if (!first && this.isPartOf(group.tokens, more.tokens)) return true;
      return more.counts === 0 && this.sameThing(group.tokens, more.tokens);
    }
    if (first && then) {
      if (!more.names && isHowLong(more.tokens)) return true;
      // "500 ft of 12 black, 2 rolls" is one line told twice.
      return group.tokens.some((token) => token.unit === "FT") && more.tokens.some((token) => token.unit !== null && token.unit !== "FT");
    }
    return more.names || more.tokens.some(tells);
  }

  private nounsIn(tokens: Token[]): string[] {
    const nouns = tokens.filter((token) => token.kind === "word" && isNoun(token, this.index)).flatMap((token) => token.means);
    return nouns.length === 0 && isBend(tokens) ? ["elbow"] : nouns;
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
    // "18/5 ... just send a roll" thinks again. "QO120 ... 4" leads to its count.
    if (/^(?:\.{2,}|…)$/.test(token.value)) return after && OPENS.test(this.text.slice(after.start, after.end)) ? "sentence" : null;
    if (token.value !== "." || !apart || atoms[token.at].gap > TOUCHING) return null;
    // The M of "$178/M. Can you" is no "M." for anything.
    // Nor is the A of "C240A." one for amps. In "24v. need a t6" somebody goes on to ask.
    const isGlued = tokens[k - 1]?.kind === "part" || (after !== undefined && (STARTS_ASKING.has(this.text.slice(after.start, after.end)) || ASKS_NEXT.test(this.text.slice(after.start, after.end))));
    const abbreviated = !isGlued && ABBREVIATED.has(atoms[token.at - 1]?.text ?? "") && atoms[token.at - 2]?.text !== "/";
    const capital = after !== undefined && /[A-Z]/.test(this.reader.raw[after.start]);
    // "24v. Can you get me one?"
    const opens = capital && OPENS.test(this.text.slice(after.start, after.end));
    return !abbreviated || (capital && after.gap > SPACED) || opens ? "sentence" : null;
  }

  /** "Contactor, 9A, 120V coil, LC1D09G7 .. 4" and "Wall pack, LED, bronze, qty 4": all of the row leads to one count. */
  private isLed(tokens: Token[], prose: boolean): boolean {
    const said = tokens.filter((token) => token.kind !== "skip" && !this.claimed(token.at));
    const counts = said.filter(isCount);
    if (!prose && counts.length === 1 && counts[0] === said.at(-1) && QUANTITY_LABEL.test(said.at(-2)?.value ?? "") && !said.some(({ value }) => value === "and" || value === "&")) return true;
    const leaders = said.filter((token) => isLeader(token.value));
    const at = said.indexOf(leaders[0]);
    return leaders.length === 1 && at > 0 && isCount(said[at + 1] ?? said[at]) && !said.slice(at + 2).some(speaks);
  }

  /** "10 boxes w/ blank covers": a word for other goods follows, and not more about the first. */
  private goesAlong(tokens: Token[], k: number): boolean {
    if (!/^(?:with|w|con)$/.test(tokens[k].value) || tokens[k].kind !== "chat") return false;
    const before = this.nounsIn(tokens.slice(0, k));
    for (const token of tokens.slice(k + 1, k + 8)) {
      // "RH2B-UAC120V with SH2B-05 sockets"
      if (token.kind === "part") return tokens.slice(0, k).some((other) => other.kind === "part" && !this.isAlike(other, token));
      if (BREAKS.has(token.value)) return false;
      if (token.kind === "word" && isNoun(token, this.index)) return before.length > 0 && !token.means.some((m) => before.includes(m));
    }
    return false;
  }

  /** Whether two part numbers are the same kind of thing. */
  private isAlike(a: Token, b: Token): boolean {
    const kinds = ({ hits }: Token) => hits.flatMap(({ item }) => [...this.index.items[item].nouns]);
    return kinds(a).some((noun) => kinds(b).includes(noun));
  }

  /** How much of the count before it the words at a token give what follows, and where they end. */
  private echoAt(tokens: Token[], k: number): { share: number; end: number } | null {
    const start = this.startOf(tokens[k].at);
    const said = SAME.exec(this.text.slice(start, start + 48));
    if (!said) return null;
    const end = start + said[0].length;
    const next = tokens.find((token) => this.startOf(token.at) >= end);
    return next && (tells(next) || next.kind === "number") ? { share: SHARE[said[1]] ?? 1, end } : null;
  }

  /** "2 black 1 white 1 red": one thing in several colors, each with its count. */
  private isNextOfKind(tokens: Token[], count: number, k: number): boolean {
    return count === k - 2 && isCount(tokens[k]) && tokens[k + 1] !== undefined && disagree([tokens[k - 1]], [tokens[k + 1]]);
  }

  /** Whether "not the QO230" is about something they asked for, or only says what the goods in front of it are not. */
  private isTakenBack(number: Token, before: Token[], ordered: Ordered): boolean {
    const items = number.hits.filter(({ sure }) => sure > 90).map(({ item }) => item);
    const isIt = (token: Token) => token.kind === "part" && token.hits.some(({ item, sure }) => sure > 90 && items.includes(item));
    if (items.some((item) => ordered().has(this.index.items[item])) || before.some(isIt)) return true;
    // Above the list it may still turn up in it.
    return ordered().size === 0 && !before.some((token) => tells(token) || isCount(token));
  }

  private segments(from: number, to: number, prose: boolean, ordered: Ordered): Segment[] {
    const { atoms } = this.reader;
    const all = this.reader.tokens(from, to);
    const prices = pricesIn(atoms, all, from, to);
    const whole = this.isLed(all, prose);
    const barred = ruledOutIn(all, this.index);
    const packed = new Map(packSizes(all));
    const isKnown = (token: Token) => token.kind === "part" && token.hits.some(({ sure }) => sure > 90);
    const isAside = (token: Token, k: number) =>
      this.claimed(token.at) || prices.some(({ used }) => token.at < used[1] && token.next > used[0]) || barred.some((one) => k >= one.from && k < one.to) || isOfEach(all, k);
    const isInPack = (token: Token) => [...packed].some(([from, to]) => token.at >= from && token.at < to);
    const starts = whole ? new Set<number>() : pairStarts(all, (token, k) => (isKnown(token) || isCount(token)) && !isAside(token, k) && !isInPack(token), (k) => this.breaksAt(all, k));
    let sized = 0;
    let priced = 0;
    const segments: Segment[] = [newSegment(false, false)];
    let depth = 0;
    let sentence = 0;
    let [name, count, part, told, pack] = [-1, -1, -1, -1, -1];
    let echoed = -1;
    let remark = -1;
    /** Goods or a count came up in this sentence: what follows may be about them. */
    let spoken = false;
    /** Inside "don't need the wire nuts or the romex", where an "or" is as good as an "and". */
    let refusing = false;
    const cut = (opens: boolean, guessed = false) => {
      const last = segments[segments.length - 1];
      if (last.tokens.length > 0 || last.price) segments.push(newSegment(opens, guessed));
      else last.opens ||= opens;
      depth = 0;
      name = count = part = told = pack = -1;
    };
    all.forEach((token, k) => {
      const price = prices.find(({ used }) => token.at < used[1] && token.next > used[0]);
      if (price) {
        if (!price.mention) segments[segments.length - 1].price ??= price;
        return;
      }
      if (this.claimed(token.at) || token.kind === "skip" || this.startOf(token.at) < echoed) {
        // "4 QO120 for Friday. Also need a motor": the day was read together with its period.
        if (depth === 0 && !whole && this.breaksAt(all, k) === "sentence") {
          cut(true);
          sentence = k + 1;
          refusing = spoken = false;
        }
        return;
      }
      if (token.value === "(") remark = Math.max(remark, remarkEnd(all, k));
      // "10 A48, ours are shot, need them today": why they ask is no part of what they ask for.
      if (k > remark && k > sentence && spoken && (LEADS_ASIDE.test(token.value) || OPENS_ASIDE.test(all[k - 1].value))) {
        const start = this.startOf(token.at);
        const end = start + asideIn(this.text.slice(start, start + LONGEST_ASIDE));
        let last = k;
        while (last < all.length && this.startOf(all[last].at) < end) last++;
        // "And 1 HOM230 from invoice 22981" is more than a word about an invoice.
        const counts = (j: number) => isCount(all[j]) && all.slice(j + 1, Math.min(last, j + 4)).some((next) => namesGoods(next, this.index));
        if (!all.slice(k, last).some((_, i) => counts(k + i))) remark = last - 1;
      }
      if (k <= remark) return;
      spoken ||= isCount(token) || speaks(token);
      // "4 QO120 not QO230" is one thing.
      const out = barred.find((one) => k >= one.from && k < one.to);
      if (out) {
        const number = k === out.from ? numberIn(out) : null;
        if (number && this.isTakenBack(number, all.slice(0, k), ordered)) {
          cut(false);
          segments[segments.length - 1].denies = refusing = true;
        }
        segments[segments.length - 1].tokens.push(token);
        return;
      }
      // "Instead of the BR120 send 4 QO120"
      if (segments[segments.length - 1].denies && barred.some((one) => one.to === k) && this.countsAhead(all, k)) {
        cut(false);
        refusing = false;
      }
      // The box of "100/box, 3" is no goods, and the 100 no count.
      sized = packed.get(token.at) ?? sized;
      if (token.at < sized) {
        segments[segments.length - 1].tokens.push(token);
        return;
      }
      // "Qty 100, 250 and 500 of RAC-2123": the counts for a price are no list of goods.
      if (k >= priced) priced = pricedAt(all, k)?.next ?? 0;
      if (k < priced) {
        segments[segments.length - 1].tokens.push(token);
        count = k;
        return;
      }
      // "4 QO120 (or 2 QO230)": the other choice is a line of its own.
      const isOther = token.value === "(" && depth === 0 && name >= 0 && /^(?:or|o)$/.test(all[k + 1]?.value ?? "") && this.countsAhead(all, k + 2);
      if (isOther || (starts.has(k) && (depth === 0 || token.value !== "("))) cut(false, true);
      if (token.value === "(") depth++;
      if (token.value === ")") depth = Math.max(0, depth - 1);
      const said = segments[segments.length - 1].tokens;
      // "We would also like 2 boxes": the verb is still to come.
      const isAdverb = token.value === "also" && said.length > 0 && !said.some((before) => speaks(before) || isCount(before));
      // "2 cases of WD-40, 12 per case": the comma parts no goods.
      const size = token.value === "," && count >= 0 && said.length < ENOUGH ? packed.get(all[k + 1]?.at) : undefined;
      const behind = size === undefined ? -1 : all.findIndex(({ at }, j) => j > k && at >= size);
      const isSaidOfIt = size !== undefined && (behind < 0 || this.breaksAt(all, behind) !== null);
      const stop = depth === 0 && !whole && !isAdverb && !isSaidOfIt ? (refusing && /^(?:or|nor|ni)$/.test(token.value) ? "piece" : this.breaksAt(all, k)) : null;
      if (stop === "sentence") refusing = false;
      // "4 QO120, sub for BR120": what it stands in for goes with it.
      if (stop === "piece" && barred.some((one) => one.from === k + 1)) return;
      if (stop) {
        cut(stop === "sentence");
        if (stop === "sentence") {
          sentence = k + 1;
          spoken = false;
        }
        segments[segments.length - 1].more ||= GOES_ON.has(token.value);
        return;
      }
      // What stands before a colon is what the rest is about, and no item of its own.
      if (token.value === ":") name = count = part = told = pack = -1;
      const echo = this.echoAt(all, k);
      if (echo) {
        cut(false);
        segments[segments.length - 1].echo = echo.share;
        echoed = echo.end;
        return;
      }
      const names = namesGoods(token, this.index);
      if (depth === 0 && !whole && this.goesAlong(all, k)) {
        cut(false, true);
        segments[segments.length - 1].along = true;
        return;
      }
      // "Only need 2 of them" is one sentence from its first word on.
      if (this.startsAsking(all, k) && all.slice(sentence, k).some((before) => speaks(before) || isCount(before))) {
        cut(true);
        sentence = k;
      }
      if (token.kind === "chat" || token.value === "no") {
        const ahead = this.text.slice(this.startOf(token.at), this.startOf(token.at) + 24);
        if (CUE_START.test(ahead) && !(SAYS_SHOULD.test(ahead) && count < 0)) cut(false);
      }
      // "Scratch that 8 QO120": the eight are what they want instead.
      if (refusing && isCount(token) && /^(?:that|it|this|nvm|nevermind|mind)$/.test(said.at(-1)?.value ?? "") && this.namesAhead(all, k)) {
        cut(false);
        refusing = false;
      }
      if (token.kind !== "part" && token.kind !== "number" && startsTakingBack(this.text, this.startOf(token.at))) {
        // "Please remove the QO230" is one thing said, from its first word on.
        if (segments[segments.length - 1].tokens.slice(-LONGEST_ASK).some((before) => speaks(before) || isCount(before))) cut(false);
        refusing = true;
      }
      if (depth === 0 && !whole) {
        // "10 breakers de 20 homeline": a figure behind "of" is a size.
        const named = name >= 0 || isRunOf(all.slice(count, told + 1)) || (pack >= 0 && told > pack);
        const next = isCount(token) && count >= 0 && !/^(?:de|of)$/.test(all[k - 1].value) && !isOfEach(all, k) && named && this.namesAhead(all, k);
        // "A QO230 4 QO120": one of the first, and four of the second.
        const counted = isCount(token) && count < 0 && part > 0 && isArticle(all[part - 1]) && all[k + 1]?.kind === "part" && areDifferent(all[part], all[k + 1]);
        const trailing = names && name >= 0 && count > name;
        // "Siemens Q220 or homeline 220": either will do.
        const another = token.kind === "part" && part >= 0 && areDifferent(all[part], token) && !/^(?:or|o)$/.test(all[k - 1].value);
        if (next || counted || trailing || another || this.isNextOfKind(all, count, k)) cut(false, true);
      }
      segments[segments.length - 1].tokens.push(token);
      if (names) name = k;
      if (token.kind === "part") part = k;
      // The 440 of "45/5 round 440 cap x 6" counts nothing, and what follows it is no new item.
      if ((isCount(token) && !(isSupply(token) && !token.unit && name >= 0)) || token.unit === "FT") {
        count = k;
        // "2 rolls 12 thhn": the count may have a size behind it.
        if (all[k + 1]?.kind === "unit") pack = k;
      } else if (tells(token)) told = k;
    });
    return segments.filter((segment) => segment.tokens.length > 0 || segment.price);
  }

  /** Whether a count and what it counts come before the next comma. */
  private countsAhead(tokens: Token[], k: number): boolean {
    for (let j = k; j < tokens.length && !this.breaksAt(tokens, j); j++) if (isCount(tokens[j])) return this.namesAhead(tokens, j);
    return false;
  }

  /** "Rtu is down need 2 hom230": why they ask is one thing, and what they ask for another. */
  private startsAsking(tokens: Token[], k: number): boolean {
    const next = tokens[k + 1];
    // "Last time we got 50 of these, this time 12"
    const isNow = tokens[k].value === "now" ? isCount(next ?? tokens[k]) : tokens[k].value === "this" && next?.value === "time" && isCount(tokens[k + 2] ?? next);
    if (isNow) return true;
    if (!STARTS_ASKING.has(tokens[k].value) || !next || !isCount(next) || !this.namesAhead(tokens, k + 1)) return false;
    // "2 rooftops. Each one needs 4 of these"
    if (tokens.slice(Math.max(0, k - 4), k).some(({ value }) => /^(?:each|every|cada)$/.test(value))) return false;
    // "Truck 3 needs 4 and truck 5 needs 2 of these"
    const isFor = (j: number) => j > 1 && j + 1 < tokens.length && tokens[j].value === tokens[k].value && isCount(tokens[j + 1]) && isCount(tokens[j - 1]) && GROUPS.has(tokens[j - 2].value);
    if (isFor(k) && tokens.slice(Math.max(0, k - LOOK_BACK), k).some((_, j, some) => isFor(k - some.length + j))) return false;
    // "14 units need 2 of these each": the units are who needs them, and no sentence of their own.
    let who = k - 1;
    while (who > 0 && /^(?:that|they|who|which|all|,)$/.test(tokens[who].value)) who--;
    if (tokens.slice(Math.max(0, who - 3), who).some((_, j, some) => groupAt(tokens, who - some.length + j) === who)) return false;
    const start = this.startOf(tokens[k].at);
    return !REFUSED.test(this.text.slice(Math.max(0, start - 24), start));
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
