import { NO_QUANTITY, readingsOf, type Reading } from "@/lib/engine/amounts";
import { asksFor, countedBy, evidenceOf, HINTED, TELLING } from "@/lib/engine/asking";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { completed, underHeading } from "@/lib/engine/borrow";
import { takesBackItself, type Change, type Changeable } from "@/lib/engine/changes";
import type { Matcher } from "@/lib/engine/match";
import { forAll, moreIn, oneOf, severalIn, sparesIn, strayIn, withSpares, type Several } from "@/lib/engine/multiples";
import { names, Weigher, without, type Piece } from "@/lib/engine/pieces";
import { pricesIn, type Price } from "@/lib/engine/prices";
import type { TextRow } from "@/lib/engine/rows";
import { FIRM, Grouper, type Group, type Range } from "@/lib/engine/segments";
import { countsStranger, describes, strangerIn, wantsThing } from "@/lib/engine/strangers";
import { SPEAKS_OF_ALL, StretchFinder, type Stretch } from "@/lib/engine/stretches";
import { TableFinder, type Cell, type Table } from "@/lib/engine/tables";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, isNoun, tells } from "@/lib/engine/traits";
import type { Unit } from "@/lib/engine/units";

/** Finds the lines of a request in its rows, whether they stand in a table, a list or a sentence. */

export interface Draft extends Changeable {
  /** Position of the row or sentence it came from, to know who its neighbours are. */
  place: number;
  /** A count said once for several things: "3 each of QO120, QO130 and QO230". */
  shared: Reading | null;
  /** Atoms of the remarks around it. */
  notes: Range[];
  /** What to ask them, when they point at something that is not in the text. */
  riddle: string | null;
  /** The count is for one of several of these: "unit" for "each unit gets 4". */
  per: string | null;
}

export type Found =
  | { draft: Draft }
  | { change: Change }
  /** Goods they speak of without a count: "they have hom120 at 4.55". `asks` when it would do as a line by itself. */
  | { mention: Draft; asks: boolean }
  /** A count nobody can place: "and another 6 for Elm". */
  | { stray: number }
  /** Goods they do not ask for here, and may go on to ask for: "we have 3 QO120 left". */
  | { talk: Draft }
  /** A count of something named elsewhere: "need 12 of those", "and 12 rolls". */
  | { count: Draft };

/** A price or a count that was said somewhere else on the page has no place in the line it is for. */
export const elsewhere = (price: Price): Price => ({ ...price, used: [0, 0] });

interface Weighed {
  group: Group;
  piece: Piece;
}

/** Two halves are one thing when the whole makes about as much sense as the first of them. */
const AS_GOOD = 3;
const SENSIBLE = 60;
/** A list goes on from the rows right above, not from what stood a hundred rows ago. */
const LOOK_BACK = 100;
/** A change that speaks of the line just before, and one that speaks of all of them. */
const BACK = /\b(?:that|it|those|actually|no|instead)\b/i;
const ALL = /\b(?:everything|all of (?:it|them|these|those)|the whole (?:list|order|thing))\b/i;
/** "Qty 2" on a row of its own counts something, and nobody has to say that they need it. */
const LABELLED = 100;
/** Known well enough to be a line next to the thing it goes with: "handy boxes with duplex covers". */
const COMPANION = 60;
const speaksOfGoods = (token: Token) => tells(token) && token.kind !== "brand";
const IT_IS = /^(?:it'?s|they'?re|es)$/;

export class LineFinder {
  private readonly stretches: StretchFinder;
  private readonly tables: TableFinder;
  private readonly grouper: Grouper;
  private readonly weigher: Weigher;
  private found: Found[] = [];
  private place = 0;
  /** What the rows below stand under. */
  private heading: Piece | null = null;
  /** "2 each of the following:" */
  private each: Reading | null = null;
  /** "6 units", and the word for one of them while a list of what each gets goes on. */
  private several: Several | null = null;
  private per: string | null = null;
  private eager = false;
  /** Rows a table shows with a count of nought. */
  readonly empty: TextRow[] = [];
  /** What no line, change or price speaks of. */
  readonly unused: { group: Group; prose: boolean }[] = [];

  constructor(
    text: string,
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    matcher: Matcher,
    private readonly claimed: (at: number) => boolean,
  ) {
    this.stretches = new StretchFinder(reader, index, claimed);
    this.tables = new TableFinder(text, reader.atoms);
    this.grouper = new Grouper(text, reader, index, claimed);
    this.weigher = new Weigher(reader, index, matcher, claimed);
  }

  /**
   * Everything asked for or changed in some rows, in the order it was written.
   * `eager` takes goods nobody here has heard of without a word that asks for them.
   */
  find(rows: TextRow[], eager = false): Found[] {
    this.eager = eager;
    this.found = [];
    this.heading = this.each = this.several = this.per = null;
    const blocks = this.tables.blocks(rows);
    blocks.forEach((block, i) => {
      if ("table" in block) return this.table(block.table);
      const next = blocks[i + 1];
      this.loose(block.rows, next !== undefined && "table" in next && next.table.header !== null);
    });
    this.multiply();
    return this.found;
  }

  /** Works out the lines that hold for one of several, now that everything has been read. */
  private multiply() {
    const { several } = this;
    // "Three panels" with so much for each of them is no order for panels.
    const isTheGroup = ({ piece }: Draft) => several !== null && piece.reading.used.some(([from, to]) => from <= several.at && several.at < to) && piece.ask.parts.length === 0;
    if (this.found.some((one) => "draft" in one && one.draft.per === several?.word && !isTheGroup(one.draft))) {
      this.found = this.found.filter((one) => !("draft" in one) || !isTheGroup(one.draft));
    }
    for (const one of this.found) {
      if (!("draft" in one) || !one.draft.per) continue;
      const { draft } = one;
      if (several?.word !== draft.per) draft.changed ??= `This is for one ${draft.per}. They do not say how many there are.`;
      else if (draft.shared) draft.shared = forAll(draft.shared, several);
      else draft.piece = { ...draft.piece, reading: forAll(draft.piece.reading, several) };
    }
  }

  private drafts = () => this.found.flatMap((one) => ("draft" in one ? [one.draft] : []));
  /** What stands above, as far up as anybody looks back. */
  private above = (): Piece[] => this.found.slice(-LOOK_BACK).flatMap((one) => ("draft" in one ? [one.draft.piece] : []));

  private draft = (piece: Piece, more: Partial<Draft> = {}): Draft => ({ piece, shared: null, notes: [], place: this.place, changed: null, riddle: null, per: this.per, ...more });

  private lastDraft(): Draft | null {
    const last = this.found.findLast((one) => "draft" in one);
    return last && "draft" in last ? last.draft : null;
  }

  /** "Same as last time", "3 of these": a line that only they can fill in. */
  pointer(range: Range, riddle: string, reading = NO_QUANTITY): Draft {
    return this.draft(this.weigher.pointer(range, reading), { riddle });
  }

  /** The same line without some of its words, which speak of something else. */
  less(draft: Draft, words: Range): Draft {
    const { ranges, price, loan, item, reading } = draft.piece;
    const left = without(ranges, [words]);
    if (left.length === 0) return draft;
    if (loan) return { ...draft, piece: { ...draft.piece, ranges: left, item: without(item, [words]) } };
    const counted = reading.qty !== null && without(reading.used, [words]).length === reading.used.length;
    return { ...draft, piece: this.weigher.weigh(left, price, { prose: true, ...(counted && { reading }) }) };
  }

  /** What some tokens say, read as a heading. */
  private about(tokens: Token[]): Piece | null {
    const telling = tokens.filter(tells);
    return telling.length > 0 ? this.weigher.weigh([[telling[0].at, telling[telling.length - 1].next]], null) : null;
  }

  /* ---------------------------------------------------------------- */
  /* Lists and sentences                                               */
  /* ---------------------------------------------------------------- */

  /** `titled`: the headings of a table stand right below these rows. */
  private loose(rows: TextRow[], titled: boolean) {
    const stretches = this.stretches.find(rows);
    let under = 0;
    let mood: boolean | null = null;
    stretches.forEach((whole, i) => {
      const stretch = this.pastGroup(whole);
      this.place++;
      const above = stretch.opens ? null : mood;
      const groups = this.grouper.groups(stretch, above);
      mood = groups.at(-1)?.asked ?? null;
      // "The contactor burnt up" is why they ask. Only "you shorted us:" speaks of what stands below it.
      if (mood === false && above !== false && !this.pointsDown(stretch)) mood = null;
      if (stretch.opens && under > 0) this.heading = this.each = this.per = null;
      if (this.counts(groups)) return;
      const next = stretches[i + 1];
      const isClosing = under > 0 && (!next || next.opens) && SPEAKS_OF_ALL.test(this.reader.atoms[stretch.from].text) && this.isRemark(groups);
      if (isClosing || this.isHeading(stretch, groups, next)) {
        const heading = this.about(groups.flatMap((group) => group.tokens));
        // "All copper sweat" on the last row is about the rows above it.
        if (isClosing) for (const draft of this.drafts().slice(-under)) draft.piece = underHeading(draft.piece, heading, this.weigher);
        else this.heading = heading;
        under = 0;
        return;
      }
      const each = this.eachOf(groups);
      if (each) {
        // Below a list with nothing under it, "need 5 of each" is about the list.
        const above = !next || next.opens ? this.drafts().slice(-under).filter(({ piece, shared }) => under > 0 && !shared && piece.reading.qty === null) : [];
        for (const draft of above) draft.shared = each;
        this.each = above.length > 0 ? null : each;
        under = 0;
        return;
      }
      const listed = (!stretch.opens && under > 0) || (next !== undefined && !next.opens && this.reader.atoms[next.from].kind === "number");
      under += this.sentences(groups, stretch.prose, titled, listed);
    });
  }

  /**
   * Hears how many there are of what a list is for one of: "2 rooftops, per
   * rooftop:". Answers whether that was all the words were for.
   */
  private counts(groups: Group[]): boolean {
    const tokens = groups.flatMap((group) => group.tokens);
    const goods = tokens.some((token) => token.kind === "part") || groups.some((group) => group.names && this.weigher.weigh(group.ranges, null).answer.match);
    const several = severalIn(tokens);
    const word = oneOf(tokens, several ?? this.several)?.word;
    if (several && (word || this.per === several.word || !this.several)) this.several = several;
    if (this.several && groups.some((group) => sparesIn(group.tokens))) this.several = { ...this.several, spare: true };
    if (!word || goods) return false;
    this.per = word;
    // "Counts are per unit, 6 units" below a list is about the list.
    const colon = tokens.at(-1)?.value === ":";
    if (!colon) for (const one of this.found) if ("draft" in one) one.draft.per ??= word;
    return true;
  }

  /** "For each of 6 units: 4 QO120, 2 QO230": hears what stands before the colon and goes on behind it. */
  private pastGroup(stretch: Stretch): Stretch {
    const tokens = this.reader.tokens(stretch.from, stretch.to);
    const colon = tokens.findIndex(({ value }) => value === ":");
    if (colon < 1 || colon === tokens.length - 1) return stretch;
    const before = tokens.slice(0, colon);
    const several = severalIn(before) ?? this.several;
    const one = oneOf(before, several);
    if (!one || before.some(({ kind }) => kind === "part")) return stretch;
    this.several = several;
    this.per = one.word;
    return { ...stretch, from: tokens[colon].next };
  }

  private pointsDown({ from, to }: Stretch): boolean {
    const { atoms } = this.reader;
    return atoms[to - 1].text === ":" || atoms.slice(from, to).some(({ text }) => /^(?:following|these|this|below)$/.test(text));
  }

  /** "All Homeline please" and "all copper sweat" ask for no thing, and say which kind the others are. */
  private isRemark(groups: Group[]): boolean {
    if (groups.some((group) => group.counts > 0 || group.cue)) return false;
    const tokens = groups.flatMap((group) => group.tokens);
    const says = tokens.filter(tells);
    return says.length > 0 && tokens.length < 9 && !tokens.some((token) => token.kind === "unknown") && says.every((token) => /^(?:brand|fact|word)$/.test(token.kind) && !isNoun(token, this.index));
  }

  /** A row that names what the rows below are about: "QO breakers:", "EMT FITTINGS". */
  private isHeading({ to, prose }: Stretch, groups: Group[], next: Stretch | undefined): boolean {
    if (!next || groups.some((group) => group.counts > 0 || group.cue)) return false;
    if (this.reader.atoms[to - 1].text === ":") return true;
    // "20 amp breakers" may head a list. "3 ton goodman condenser" is on it.
    if (groups.some((group) => !group.names && wantsThing(group.tokens))) return false;
    const tokens = groups.flatMap((group) => group.tokens);
    const isRemark = this.isRemark(groups);
    // "Typing this with gloves on." is a sentence, and heads nothing.
    if (!isRemark && this.reader.atoms[to - 1].text === "." && tokens.filter(({ kind }) => kind === "chat").length > 1) return false;
    if (!isRemark && groups.some((group) => group.asked)) return false;
    if (prose || tokens.length > 5 || tokens.some((token) => token.kind === "part" || token.kind === "number") || !tokens.some(tells)) return false;
    const below = this.reader.tokens(next.from, next.to);
    return below.some(isCount) && (isRemark ? below.some(tells) : !tokens.some((token) => token.kind === "fact" && below.length < 3));
  }

  /** "2 each of the following:" */
  private eachOf(groups: Group[]): Reading | null {
    if (groups.length !== 1 || groups[0].tokens.some((token) => tells(token) || token.kind === "unknown")) return null;
    const [reading] = readingsOf(this.reader, groups[0].tokens);
    return reading.each && reading.qty !== null ? reading : null;
  }

  /** Reads the groups of one stretch and keeps those that ask for something. Answers how many. */
  private sentences(groups: Group[], prose: boolean, titled = false, listed = false): number {
    const read = this.merged(groups.flatMap((group) => this.parted(group, prose)), prose);
    const above = this.above();
    // "THHN is at $178/M. Can you do 4 reels black?"
    const priced: Weighed[] = [];
    read.forEach((one, i) => {
      if (one.group.cue) return;
      const beside = [one.group.another ? undefined : read[i - 1], read[i + 1]?.group.another ? undefined : read[i + 1]].flatMap((other) =>
        other?.group.sentence === one.group.sentence ? [other.piece] : [],
      );
      const before = priced.slice(-LOOK_BACK).filter(({ group }) => group.sentence !== one.group.sentence);
      one.piece = completed(one.piece, { colon: this.about(one.group.heading), heading: this.heading, beside, above: [...above, ...before.map(({ piece }) => piece)] }, this.weigher, prose);
      if (one.group.price && countedBy(one.piece) < HINTED) priced.push(one);
    });
    const pieces = this.accompanied(read, prose);
    // "10 each of A and B, and 4 each of C and D"
    const givers = pieces.flatMap(({ group, piece }, at) => (piece.reading.each && piece.reading.qty !== null ? [{ at, sentence: group.sentence, reading: piece.reading }] : []));

    const ofEach = this.ofEach(pieces);

    let kept = 0;
    /** "QO120 dual function? forget those": goods they thought of a moment ago, and that are no line. */
    let idle = false;
    for (const [i, { group, piece: own }] of pieces.entries()) {
      if (group.cue) {
        if (group.cue === "remove" && idle && !names(own)) continue;
        const written = this.written(group);
        const goods = group.tokens.find((token) => tells(token) || token.kind === "number");
        const { atoms } = this.reader;
        const itself = goods !== undefined && takesBackItself(written.toLowerCase(), atoms[goods.at].start - atoms[group.tokens[0].at].start);
        if (itself && !names(own)) continue;
        const [back, all] = [!itself && BACK.test(written), ALL.test(written)];
        this.found.push({ change: { cue: group.cue, piece: own, back, all } });
        continue;
      }
      const each = ofEach.get(i);
      if (each !== undefined) {
        if (each) this.found.push({ draft: this.draft({ ...own, reading: NO_QUANTITY }, { shared: each }) });
        if (each) kept++;
        continue;
      }
      const spared = this.lastDraft();
      const more = moreIn(group.tokens);
      if (more !== null && spared && spared.place >= this.place - 1) {
        spared.piece = { ...spared.piece, reading: withSpares(spared.piece.reading, more) };
        continue;
      }
      const stray = strayIn(group.tokens);
      if (stray !== null && spared?.place === this.place) {
        this.found.push({ stray });
        continue;
      }
      const before = group.along ? pieces[i - 1]?.piece.reading : this.echoed(group);
      const wanted = !before && !asksFor(own, group, prose) && this.isWanted(group, i, prose, listed);
      const piece = wanted ? this.weigher.unheardOf(own, group.tokens) : own;
      const asks = before ? group.asked !== false : (wanted || asksFor(piece, group, prose)) && !(titled && this.isTitle({ group, piece }));
      idle = names(piece) && !asks;
      const inSentence = givers.filter(({ at, sentence }) => at !== i && sentence === group.sentence);
      const giver = inSentence.findLast(({ at }) => at < i) ?? inSentence[0];
      const shared = piece.reading.qty === null ? (before ? { ...before, unit: null } : (giver?.reading ?? this.each)) : null;
      const counted = countedBy(piece) >= HINTED || shared !== null;
      if (group.price && !counted && !names(piece)) {
        // "We paid 11.95 on the last wing" is about the line before it.
        const last = this.lastDraft();
        if (last && last.place >= this.place - 1) last.piece = { ...last.piece, price: last.piece.price ?? (last.place === this.place ? group.price : elsewhere(group.price)) };
      } else if (!counted && prose && names(piece) && (group.price || (!asks && group.asked !== false && this.isClear(piece)))) {
        this.found.push({ mention: this.draft(piece), asks });
      } else if (group.asked === false && this.isClear(piece)) {
        this.found.push({ talk: this.draft(piece) });
      } else if (asks) {
        const as = before && piece.reading.qty === null && before.qty !== null ? { changed: `${group.echo === null ? "No count of their own" : "Counted by the line before it"}, so ${before.qty} of these${group.echo === null ? " as well" : ""}.` } : {};
        this.found.push({ draft: this.draft(piece, { shared, per: this.perOne(group, groups, prose), ...as }) });
        kept++;
      } else if (countedBy(piece) >= FIRM && !names(piece) && (group.asked === true || piece.reading.prior >= LABELLED || this.isAfterTalk())) {
        this.found.push({ count: this.draft(this.pointedAt(group, piece), { riddle: "They do not say what they want here. Ask what they need." }) });
      } else this.unused.push({ group, prose });
    }
    return kept;
  }

  /**
   * "The QO230 burnt up and so did the QO120. Need one of each": the count at the
   * end is for all of them. Answers with what counts each piece, and with null for
   * words that hold nothing but that count.
   */
  private ofEach(pieces: Weighed[]): Map<number, Reading | null> {
    const counts = new Map<number, Reading | null>();
    pieces.forEach(({ group, piece }, i) => {
      const { reading } = piece;
      if (!reading.each || reading.qty === null || group.asked === false || group.cue) return;
      const behind = reading.used.at(-1)![1];
      if (group.tokens.some((token) => token.at >= behind && speaksOfGoods(token))) return;
      let before = 0;
      for (let k = i - 1; k >= 0 && pieces[k].group.sentence >= group.sentence - 1; k--) {
        const other = pieces[k];
        if (other.group.cue || countedBy(other.piece) >= FIRM || !names(other.piece) || !other.group.tokens.some(speaksOfGoods)) break;
        counts.set(k, { ...reading, unit: null });
        before++;
      }
      if (before > 0 && !names(piece)) counts.set(i, null);
    });
    return counts;
  }

  /** Goods we have never heard of, asked for the way goods are: in a list, or by somebody who says that they need them. */
  private isWanted({ asked, tokens }: Group, i: number, prose: boolean, listed: boolean): boolean {
    return asked !== false && (!prose || asked === true || ((listed || this.eager) && i === 0)) && wantsThing(tokens, { asked: asked === true, listed: !prose });
  }

  /** The count of the line before, for "same count in the 50 amp" and "half that in the 60". */
  private echoed({ echo }: Group): Reading | undefined {
    const last = echo === null ? null : this.lastDraft();
    const reading = last?.shared ?? last?.piece.reading;
    return reading && reading.qty !== null ? { ...reading, qty: Math.ceil(reading.qty * echo!), used: [], how: null } : undefined;
  }

  /** "Larkmoor Foods, Plant 2" over a table: nobody asks for it, and we do not know it. */
  private isTitle({ group, piece }: Weighed): boolean {
    return group.asked !== true && !piece.answer.match && piece.ask.parts.length === 0;
  }

  /** What the count of a group is for one of: "each unit gets 4 of these, 12 of those". */
  private perOne(one: Group, groups: Group[], prose: boolean): string | null {
    const { tokens, sentence } = one;
    const known = severalIn(tokens) ?? this.several;
    const own = oneOf(tokens, known);
    // "One alarm per unit. We would also like 2 boxes of batteries.": the next sentence is about all of it again.
    if (own?.leads) this.per = own.word;
    else if (own) return own.word;
    else if (this.per && prose && !groups.some((group) => group.sentence === sentence && oneOf(group.tokens, known))) this.per = null;
    if (this.per || !known) return this.per;
    // "4 QO120 and 2 QO230 for each of the three panels": the end of the sentence holds for its start.
    const later = groups.slice(groups.indexOf(one) + 1).filter((group) => group.sentence === sentence).map((group) => oneOf(group.tokens, known));
    return later.find((per) => per?.forAll)?.word ?? null;
  }

  /** "Last time we got 50 QO120, this time 12" */
  private isAfterTalk(): boolean {
    const last = this.found.at(-1);
    return last !== undefined && "talk" in last && last.talk.place === this.place;
  }

  /** Known for what it is without a count. */
  private isClear({ answer, ask }: Piece): boolean {
    return answer.match !== null && answer.match.confidence >= TELLING && (ask.parts.length > 0 || ask.hasNoun);
  }

  /** "2 of these": what follows the count stands for the item. */
  private pointedAt({ ranges }: Group, { reading }: Piece): Piece {
    const [rest] = without(ranges, reading.used).filter(([from]) => from >= (reading.used.at(-1)?.[1] ?? 0));
    return this.weigher.pointer(rest ?? ranges[0], reading);
  }

  private written({ ranges }: Group): string {
    const { atoms, raw } = this.reader;
    return raw.slice(atoms[ranges[0][0]].start, atoms[ranges[ranges.length - 1][1] - 1].end);
  }

  private weighed = (group: Group, prose: boolean): Weighed => ({ group, piece: this.weigher.weigh(group.ranges, group.price, { prose }) });

  /** "10 QO120" and "3 ton goodman condenser" on the next row: cuts off what is no part of the thing before it. */
  private parted(group: Group, prose: boolean): Weighed[] {
    const itemOf = (tokens: Token[]) => this.weigher.weigh([[tokens[0].at, tokens[tokens.length - 1].next]], null, { prose }).answer.match?.item ?? null;
    const parts: Group[] = [];
    let rest = group;
    for (let at = this.strangerIn(rest, itemOf); at !== null; at = this.strangerIn(rest, itemOf)) {
      const [first, second] = this.grouper.part(rest, at);
      parts.push(first);
      rest = second;
    }
    return [...parts, rest].map((part) => this.weighed(part, prose));
  }

  private strangerIn({ cue, tokens }: Group, itemOf: (tokens: Token[]) => Item | null): number | null {
    return cue ? null : strangerIn(tokens, this.reader.atoms, itemOf, this.index);
  }

  /** "QO120, square d breaker" was cut in two, and reads better as one. So does "2 35/5 440 oval caps". */
  private merged(pieces: Weighed[], prose: boolean): Weighed[] {
    const kept: Weighed[] = [];
    for (const one of pieces) {
      const last = kept.at(-1);
      const whole = last && (this.isLoose(last, one) ? this.joined(last, one, prose) : this.described(last, one, prose));
      if (whole) kept[kept.length - 1] = whole;
      else kept.push(one);
    }
    return kept;
  }

  /** Goods that go with others are a line when we know them. If not, the words are about the others. */
  private accompanied(pieces: Weighed[], prose: boolean): Weighed[] {
    const kept: Weighed[] = [];
    for (const one of pieces) {
      const last = kept.at(-1);
      const known = (one.piece.answer.match?.confidence ?? 0) >= COMPANION;
      if (one.group.along && !known && last && !last.group.cue) kept[kept.length - 1] = this.together(last, one, prose);
      else kept.push(one);
    }
    return kept;
  }

  /** Whether a piece may still belong to the one before it. */
  private isLoose({ group: before, piece }: Weighed, { group }: Weighed): boolean {
    if (before.cue || group.cue || group.stranger || !piece.answer.match) return false;
    // "10 QO120, an EMT bender": more words hardly lower the score of a part number, whatever they say.
    if (countsStranger(group.tokens) && !describes(group.tokens, piece.answer.match.item, this.index, this.reader.atoms)) return false;
    if (group.guessed) return before.counts >= FIRM;
    const parts = group.tokens.filter((token) => token.kind === "part");
    // "10 siemens 20a singles. q120": the number of what was just asked for.
    if (parts.length > 0) return group.counts === 0 && group.tokens.length < 4 && !before.tokens.some((token) => token.kind === "part");
    return group.counts < FIRM && before.sentence === group.sentence;
  }

  /** "24 filters, 20x20x1" and "20 filters 20x20x1. They want MERV 13.": a size or a rating, and nothing that is one. */
  private described(first: Weighed, second: Weighed, prose: boolean): Weighed | null {
    if (this.isNamedNext(first, second)) return second;
    // "They want MERV 13. 24 filters, 20x20x1" says it the other way round.
    const [goods, detail] = first.group.counts >= FIRM || second.group.counts < FIRM ? [first, second] : [second, first];
    // "The contactor is welded shut. It's a 3 pole 40 amp with a 24 volt coil."
    const itIs = goods === first && IT_IS.test(second.group.tokens[0].value);
    if (first.group.cue || second.group.cue || (goods.group.counts < FIRM && !itIs) || goods.group.along || detail.group.along || detail.group.price) return null;
    if (first.group.stranger || second.group.stranger || countsStranger(detail.group.tokens)) return null;
    const said = evidenceOf(detail.piece);
    const own = evidenceOf(goods.piece);
    if (said.number || detail.piece.ask.hasNoun || !said.detail || said.strange.length > 0 || countedBy(detail.piece) > (itIs ? HINTED : 0) || !own.noun) return null;
    const whole = this.together(first, second, prose);
    if (itIs && first.group.asked === false) whole.group.asked = null;
    const sure = whole.piece.answer.match?.confidence ?? 0;
    // Without a size of its own it is this one or none.
    return sure > (own.figure ? (goods.piece.answer.match?.confidence ?? 0) : 0) ? whole : null;
  }

  /** "Do you have a multimeter in stock? The Fluke 116.": what the second one is called says it all. */
  private isNamedNext({ group, piece }: Weighed, { piece: next }: Weighed): boolean {
    const nouns = next.ask.parts.length > 0 ? next.answer.match?.item.nouns : undefined;
    const { number, detail } = evidenceOf(piece);
    if (!nouns || number || detail || group.cue || group.price || countedBy(piece) > HINTED) return false;
    const said = group.tokens.filter((token) => isNoun(token, this.index));
    return said.length > 0 && said.every((token) => token.means.some((m) => nouns.has(m)));
  }

  private together({ group: before }: Weighed, { group }: Weighed, prose: boolean): Weighed {
    const ranges = [...before.ranges, ...group.ranges];
    const tokens = [...before.tokens, ...group.tokens];
    return {
      piece: this.weigher.weigh(ranges, before.price ?? group.price, { prose }),
      group: { ...before, ranges, tokens, counts: Math.max(before.counts, group.counts) },
    };
  }

  private joined(first: Weighed, second: Weighed, prose: boolean): Weighed | null {
    const whole = this.together(first, second, prose);
    const { match, quality } = whole.piece.answer;
    if (!match || quality < Math.max(SENSIBLE, first.piece.answer.quality - AS_GOOD)) return null;
    // "4 QO120 6 QO130": both halves are better off alone.
    return second.group.guessed && second.piece.answer.quality > quality + AS_GOOD ? null : whole;
  }

  /* ---------------------------------------------------------------- */
  /* Tables                                                            */
  /* ---------------------------------------------------------------- */

  private table({ rows, unit }: Table) {
    let last: Draft | null = null;
    for (const { row, cells } of rows) {
      this.place++;
      const named = cells.filter((cell) => cell.role === "part" || cell.role === "item");
      const ranges = named.map((cell): Range => [cell.from, cell.to]);
      const quantity = this.quantityIn(cells, unit ?? null);
      const notes = cells.filter((cell) => cell.role === "note").map((cell): Range => [cell.from, cell.to]);
      if (quantity === 0) {
        this.empty.push(row);
        continue;
      }
      if (ranges.length === 0) continue;
      const words = ranges.flatMap(([from, to]) => this.reader.tokens(from, to));
      if (!words.some((token) => tells(token) || token.kind === "unknown" || token.kind === "number")) continue;
      const price = this.priceOf(cells);
      if (!quantity && last && !row.opens && !cells.some((cell) => cell.role === "part")) {
        // The description ran over onto a row of its own.
        const whole = this.weigher.weigh([...last.piece.ranges, ...ranges], last.piece.price, { reading: last.piece.reading });
        if (whole.answer.quality >= last.piece.answer.quality - 5) last.piece = whole;
        continue;
      }
      if (!quantity && !words.some((token) => token.kind === "part" || token.kind === "code")) {
        // "ELECTRICAL" across the table is a heading.
        this.heading = this.about(words);
        continue;
      }
      const inWords = price ? null : this.priceIn(ranges);
      const piece = this.weigher.weigh(inWords ? without(ranges, [inWords.used]) : ranges, price ?? inWords, { reading: quantity ?? NO_QUANTITY });
      const line = underHeading(piece, this.heading, this.weigher);
      last = this.draft({ ...line, rival: this.rivalIn(cells, line.reading) }, { notes });
      this.found.push({ draft: last });
    }
  }

  /** What a second column of numbers says when it could be the counts as well. */
  private rivalIn(cells: Cell[], { qty }: Reading): number | null {
    const cell = cells.find(({ role }) => role === "rival");
    const other = cell && this.reader.tokens(cell.from, cell.to).find((token) => token.kind === "number");
    return other && other.n !== qty ? other.n : null;
  }

  /** What the count column says: a reading, nought, or nothing. */
  private quantityIn(cells: Cell[], headed: Unit | null): Reading | 0 | null {
    const cell = cells.find(({ role }) => role === "qty");
    if (!cell) return null;
    const tokens = this.reader.tokens(cell.from, cell.to).filter((token) => !this.claimed(token.at));
    if (tokens.some((token) => token.kind === "number" && token.n === 0)) return 0;
    const reading = readingsOf(this.reader, tokens).find(({ qty }) => qty !== null);
    if (!reading) return null;
    const unit = cells.filter(({ role }) => role === "unit").flatMap(({ from, to }) => this.reader.tokens(from, to)).find((token) => token.unit)?.unit;
    return { ...reading, prior: 100, unit: reading.unit ?? unit ?? headed };
  }

  /** "Lamp LED T8. Target price $7.45 each" in one cell. */
  private priceIn(ranges: Range[]): Price | null {
    const { atoms } = this.reader;
    const named = ranges.flatMap(([from, to]) => pricesIn(atoms, this.reader.tokens(from, to), from, to));
    return named.find(({ used: [from, to] }) => to - from > 1) ?? null;
  }

  private priceOf(cells: Cell[]): Price | null {
    const cell = cells.find(({ role }) => role === "price");
    if (!cell) return null;
    const tokens = this.reader.tokens(cell.from, cell.to);
    const [named] = pricesIn(this.reader.atoms, tokens, cell.from, cell.to);
    if (named) return named;
    const number = tokens.find((token: Token) => token.kind === "number" && token.n > 0);
    return number ? { value: number.n, per: null, used: [number.at, number.next] } : null;
  }
}
