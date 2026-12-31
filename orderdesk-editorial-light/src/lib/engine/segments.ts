import { GROUPS, isLeader, isSupply, LONGEST_ASK, readingsOf } from "@/lib/engine/amounts";
import { moodOf } from "@/lib/engine/asking";
import type { CatalogIndex } from "@/lib/engine/book-index";
import { CUE_START, cueIn, SAYS_SHOULD, type Cue } from "@/lib/engine/changes";
import { isSize } from "@/lib/engine/numbers";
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
  /** "With" stands in front of it: "boxes with blank covers". */
  along: boolean;
  /** "Same count in the 50 amp" is 1, "half that in the 60" is a half: how much of the count before it. */
  echo: number | null;
  /** Cut off the words before it, because it speaks of something else. */
  stranger?: boolean;
  /** "And so is the range outlet": another thing than the one before it. */
  another: boolean;
}

/** From here on a number is a count, and not a stray figure. */
export const FIRM = 75;

const BREAKS = new Set([",", ";", "|", "\u2022", "&", "+", "and", "n", "plus", "also", "then", "y", "ademas", "tambien"]);
const isArticle = ({ value }: Token) => /^(?:a|an|another|una?)$/.test(value);
/** A sentence that opens with one of these goes on asking. */
export const GOES_ON = new Set(["and", "n", "also", "plus", "then", "oh", "y", "tambien", "ademas", "+", "&"]);
const ABBREVIATED = new Set(
  `ea pc pcs pce qty no nos num ft in approx dia sq gal lb lbs oz amp amps v co inc st mr mrs ms dr jr sr ex etc vs w min max misc elec mech
  bldg sch ga hp ph temp conn cplg brkr blk wht grn str sol ins a p m x bx bxs rl rls cs pk pkg ctn cyl std reg req dept attn ave rd blvd tel
  ext cat mfg mfr equiv eq alum cu al galv ss od id wt`.split(/\s+/),
);
/** Words that start to ask in the middle of a sentence nobody put a period in. */
const STARTS_ASKING = new Set(["need", "needs", "needing", "want", "wants", "gimme", "necesito", "necesitamos", "ocupo", "ocupamos"]);
/** "Don't need 4 HOM120" does not ask. */
const REFUSED = /\b(?:not|never|no longer|no|don'?t|doesn'?t|didn'?t|won'?t) (?:really |even )?$/;
const QUANTITY_LABEL = /^(?:qty|quantity|cant|cantidad|count|price|size|color|part|item)$/;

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
}

const newSegment = (opens: boolean, guessed: boolean): Segment => ({ tokens: [], more: false, price: null, opens, guessed, along: false, echo: null });

export class Grouper {
  constructor(
    private readonly text: string,
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    private readonly claimed: (at: number) => boolean,
  ) {}

  /** `before` is the mood of the row above, which a row that starts with "and" or a count goes on in. */
  groups({ from, to, prose }: Stretch, before: boolean | null = null): Group[] {
    const groups: Group[] = [];
    let current: Group | null = null;
    let heading: Token[] = [];
    let sentence = 0;
    const segments = this.segments(from, to, prose);
    const [opening] = segments[0]?.tokens ?? [];
    let asked = opening && (goesOn(opening) || /^(?:a|an|some|the)$/.test(opening.value)) ? before : null;
    for (const segment of segments) {
      const last = groups.at(-1);
      // "30 amp, non fused, outdoor. Qty two."
      const counts = last !== undefined && last.names && last.counts < FIRM && isJustACount(segment.tokens);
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
      if (colon > 0 && !before.some((token) => isCount(token) || token.kind === "part") && tokens.length > colon + 1) {
        const rest = tokens.slice(colon + 1);
        // "12/2 NM: 6 rolls" names it first and counts it after.
        if (!rest.some(speaks)) tokens = [...before, ...rest];
        else {
          // "Breakers: 12 QO120" and "Kitchen: 4 GFCI". What it is about helps, where it goes does not.
          heading = before.filter(tells);
          tokens = rest;
        }
      }
      asked = this.moodOf(tokens) ?? asked;
      const group = this.group(tokens, segment, asked, heading, sentence);
      // "Correction: 14 BR120"
      group.cue ??= tokens === segment.tokens ? null : cueIn(this.written(segment.tokens));
      if (current && !current.cue && !group.cue && current.tokens.length < LONGEST_ASK && this.belongs(current, group)) this.join(current, group);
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

  private group(tokens: Token[], { price, guessed, along, echo }: Segment, asked: boolean | null, heading: Token[], sentence: number): Group {
    const ranges: Range[] = [];
    for (const { at, next } of tokens) {
      const last = ranges.at(-1);
      if (last?.[1] === at) last[1] = next;
      else ranges.push([at, next]);
    }
    return {
      tokens, ranges, price, asked, heading, sentence, guessed, along, echo,
      another: /^so (?:is|are|was|were|did)$/.test(tokens.slice(0, 2).map(({ value }) => value).join(" ")),
      cue: cueIn(this.written(tokens)),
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
    group.asked = more.asked ?? group.asked;
  }

  /** Whether some more words still speak of the same thing. */
  private belongs(group: Group, more: Group): boolean {
    // Whether these are two things is settled once both have been matched.
    if (more.along || more.echo !== null || group.tokens.length > ENOUGH) return false;
    // "45/5 round caps, 8 of them": a count and nothing else goes with what stands before it.
    // "I need 40 breakers and 12 rolls" counts two things.
    const twice = group.counts >= FIRM && more.counts >= FIRM && more.tokens.some((token) => token.unit !== null && token.unit !== "EA");
    const lengths = [group, more].filter(({ tokens }) => tokens.some((token) => token.unit === "FT")).length;
    // "The 50 amp is fried and so is the range outlet": two things went.
    if (more.another) return false;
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
    if (token.value !== "." || !apart || atoms[token.at].gap > TOUCHING) return null;
    // The M of "$178/M. Can you" is no "M." for anything.
    const abbreviated = ABBREVIATED.has(atoms[token.at - 1]?.text ?? "") && atoms[token.at - 2]?.text !== "/";
    const capital = after !== undefined && /[A-Z]/.test(this.reader.raw[after.start]);
    return !abbreviated || (capital && after.gap > SPACED) ? "sentence" : null;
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

  private segments(from: number, to: number, prose: boolean): Segment[] {
    const { atoms } = this.reader;
    const all = this.reader.tokens(from, to);
    const prices = pricesIn(atoms, all, from, to);
    const whole = this.isLed(all, prose);
    const segments: Segment[] = [newSegment(false, false)];
    let depth = 0;
    let sentence = 0;
    let [name, count, part, told] = [-1, -1, -1, -1];
    let echoed = -1;
    let remark = -1;
    const cut = (opens: boolean, guessed = false) => {
      const last = segments[segments.length - 1];
      if (last.tokens.length > 0 || last.price) segments.push(newSegment(opens, guessed));
      else last.opens ||= opens;
      depth = 0;
      name = count = part = told = -1;
    };
    all.forEach((token, k) => {
      const price = prices.find(({ used }) => token.at < used[1] && token.next > used[0]);
      if (price) {
        segments[segments.length - 1].price ??= price;
        return;
      }
      if (this.claimed(token.at) || token.kind === "skip" || this.startOf(token.at) < echoed) return;
      if (token.value === "(") remark = Math.max(remark, remarkEnd(all, k));
      if (k <= remark) return;
      if (token.value === "(") depth++;
      if (token.value === ")") depth = Math.max(0, depth - 1);
      const said = segments[segments.length - 1].tokens;
      // "We would also like 2 boxes": the verb is still to come.
      const isAdverb = token.value === "also" && said.length > 0 && !said.some((before) => speaks(before) || isCount(before));
      const stop = depth === 0 && !whole && !isAdverb ? this.breaksAt(all, k) : null;
      if (stop) {
        cut(stop === "sentence");
        if (stop === "sentence") sentence = k + 1;
        segments[segments.length - 1].more ||= GOES_ON.has(token.value);
        return;
      }
      // What stands before a colon is what the rest is about, and no item of its own.
      if (token.value === ":") name = count = part = told = -1;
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
      if (depth === 0 && !whole) {
        // "10 breakers de 20 homeline": a figure behind "of" is a size.
        const next = isCount(token) && count >= 0 && !/^(?:de|of)$/.test(all[k - 1].value) && !isOfEach(all, k) && (name >= 0 || isRunOf(all.slice(count, told + 1))) && this.namesAhead(all, k);
        const trailing = names && name >= 0 && count > name;
        // "Siemens Q220 or homeline 220": either will do.
        const another = token.kind === "part" && part >= 0 && areDifferent(all[part], token) && !/^(?:or|o)$/.test(all[k - 1].value);
        if (next || trailing || another || this.isNextOfKind(all, count, k)) cut(false, true);
      }
      segments[segments.length - 1].tokens.push(token);
      if (names) name = k;
      if (token.kind === "part") part = k;
      // The 440 of "45/5 round 440 cap x 6" counts nothing, and what follows it is no new item.
      if ((isCount(token) && !(isSupply(token) && !token.unit && name >= 0)) || token.unit === "FT") count = k;
      else if (tells(token)) told = k;
    });
    return segments.filter((segment) => segment.tokens.length > 0 || segment.price);
  }

  /** "Rtu is down need 2 hom230": why they ask is one thing, and what they ask for another. */
  private startsAsking(tokens: Token[], k: number): boolean {
    const next = tokens[k + 1];
    if (!STARTS_ASKING.has(tokens[k].value) || !next || !isCount(next) || !this.namesAhead(tokens, k + 1)) return false;
    // "2 rooftops. Each one needs 4 of these"
    if (tokens.slice(Math.max(0, k - 4), k).some(({ value }) => /^(?:each|every|cada)$/.test(value))) return false;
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
