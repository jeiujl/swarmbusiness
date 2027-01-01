import { NO_QUANTITY, PRICED_BY, readingsOf, type Reading } from "@/lib/engine/amounts";
import { askOf } from "@/lib/engine/ask";
import { asksFor, countedBy, evidenceOf, HINTED, insists, TELLING } from "@/lib/engine/asking";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { completed, underHeading } from "@/lib/engine/borrow";
import { takenIn, type Change, type Changeable, type Taken } from "@/lib/engine/changes";
import type { Matcher } from "@/lib/engine/match";
import { countUnlessNoted, forAll, isOfEach, kitsIn, moreIn, oneOf, severalIn, sparesIn, speaksOfKits, strayIn, withSpares, type Several } from "@/lib/engine/multiples";
import { names, Weigher, without, type Piece } from "@/lib/engine/pieces";
import { isNamedPrice, pricesIn, type Price } from "@/lib/engine/prices";
import type { TextRow } from "@/lib/engine/rows";
import { firstAfter } from "@/lib/engine/text";
import { FIRM, Grouper, headsOthers, isNextNumber, NOW, type Group, type Range } from "@/lib/engine/segments";
import { countsPlainly, countsStranger, describes, strangerIn, wantsThing } from "@/lib/engine/strangers";
import { SPEAKS_OF_ALL, StretchFinder, type Stretch } from "@/lib/engine/stretches";
import { headsList, isUnseen, leadsIn } from "@/lib/engine/taking-back";
import { TableFinder, type Cell, type Table, type TableRow } from "@/lib/engine/tables";
import { onlyRulesOut } from "@/lib/engine/ruled-out";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, isNoun, isPartNumber, tells } from "@/lib/engine/traits";
import { isMeasure, isShortUnit, ouncesIn, printedUnit, TIMES, type Unit } from "@/lib/engine/units";
import { ASKED_FOR } from "@/lib/engine/words";
import type { LeftOff, Span } from "@/lib/types";

/** Finds the lines of a request in its rows, whether they stand in a table, a list or a sentence. */

/** "Should be under 200", "invoice should be 200": what it may cost. */
const MONEY_TALK = /\b(?:under|below|less than|at most|no more than) \$?\d|\d or less\b|\b(?:budget|invoice|bill|cost|costs|price) (?:should|must|has to|needs to|can't|cannot)\b/i;

/** Nobody describes one thing in more words than this. */
const LONGEST_THING = 60;

/** "Need a 30 lb jug": one of what they just asked about. */
function containerIn({ reading, tokens }: Piece): Reading | null {
  const k = tokens.findIndex(({ unit, kind }) => kind === "unit" && unit !== null && CONTAINERS.has(unit));
  const article = tokens.findIndex(({ value }) => /^(?:a|an|one|un|una)$/.test(value));
  // The 30 lb of the jug is how much is in it.
  return k > article && article >= 0 && (reading.qty === null || reading.unit === "LB" || ouncesIn(reading.unit) !== null) ? { ...reading, qty: 1, unit: tokens[k].unit, prior: FIRM, used: [[tokens[article].at, tokens[k].next]], inEach: null } : null;
}
/** Atoms of a heading that says nothing else, colon and all: "Here is what you sent wrong:". */
const SHORT_HEADING = 7;
/** "Truck stock is out, the list:" says why, and points to what they want. */
const THE_LIST = /[,.;-] ?(?:and |so )?(?:here(?:'s| is| are) )?(?:the|my|our|this|today'?s|a) (?:[a-z]+ )?(?:list|order|request|needs|wish ?list)\W*$/;
const CONTAINERS = new Set<Unit>(["CYL", "BX", "CS", "RL", "CAN", "BG", "DRUM", "PAIL", "GAL", "QT", "PT"]);

const isByLetter = (unit: Unit | null): boolean => unit === "HUNDRED" || unit === "THOUSAND";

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
  /** They said the new count plainly, so what changed is worth knowing and not worth asking. */
  told?: boolean;
  /** So many on top of the count: "plus 2 spares". */
  spare?: number;
  /** What stands under Notes and is about the goods: "cogged". */
  noted?: Range[];
  /** The same, when no item of ours answers to it. */
  beside?: string;
  /** What they want it on: "They wrote “only if you have them in stock”." `onStock` when the stock can answer that. */
  hangs?: { words: string; onStock: boolean };
}

export type Found =
  | { draft: Draft }
  | { change: Change }
  /** Words that would take something back and do not say it for certain. Only a person can tell. */
  | { aside: Span }
  /** Goods they speak of without a count: "they have hom120 at 4.55". `asks` when it would do as a line by itself. */
  | { mention: Draft; asks: boolean }
  /** A count nobody can place: "and another 6 for Elm". */
  | { stray: number }
  /** Goods they do not ask for here, and may go on to ask for: "we have 3 QO120 left". */
  | { talk: Draft }
  /** A count of something named elsewhere: "need 12 of those", "and 12 rolls". */
  | { count: Draft; instead?: boolean };

/** A price or a count that was said somewhere else on the page has no place in the line it is for. */
export const elsewhere = (price: Price): Price => ({ ...price, used: [0, 0] });

function addSpares(draft: Draft) {
  const { piece, shared, spare = 0 } = draft;
  if (shared) draft.shared = withSpares(shared, spare);
  else draft.piece = { ...piece, reading: withSpares(piece.reading, spare) };
}

interface Weighed {
  group: Group;
  piece: Piece;
}

/** Two halves are one thing when the whole makes about as much sense as the first of them. */
const AS_GOOD = 3;
const SENSIBLE = 60;
/** A list goes on from the rows right above, not from what stood a hundred rows ago. */
const LOOK_BACK = 100;
/** So many groups to each side of one are asked what its count is for. */
const BESIDE = 24;
/** A change that speaks of the line just before, and one that speaks of all of them. */
const BACK = /\b(?:that|it|those|actually|no|instead)\b/i;
const ALL = /\b(?:everything|all of (?:it|them|these|those)|the whole (?:list|order|thing))\b/i;
const HAS_THE_REST = /\b(?:ha(?:ve|s)|got)\b/i;
/** "Qty 2" on a row of its own counts something, and nobody has to say that they need it. */
const LABELLED = 100;
/** Fewer rows than this without a count are rows somebody forgot. */
const FEWEST_BLANK = 3;
/** Known well enough to be a line next to the thing it goes with: "handy boxes with duplex covers". */
const COMPANION = 60;
const speaksOfGoods = (token: Token) => tells(token) && token.kind !== "brand";
const ONE_OF = /^(?:an?|another|una?|otr[oa])$/;
const IT_IS = /^(?:it'?s|they'?re|es)$/;
/** A column for whatever they have to say. "Location", "Tag" and "Area" say where it goes. */
const REMARKS = /^(?:notes?|remarks?|comments?)\b/;
/** "For the boiler room" in a column of notes, and "range" beside a 50 amp breaker. */
const IS_FOR = /^(?:for|in|at|on|by|near|under|above|behind|from|to|unit|rm|room|floor|bldg|building|range|dryer|oven|stove|washer|dishwasher|microwave|spa|pool|water|welder|furnace|boiler|ac)$/;
const DENIES = /^(?:not|no|without|except|w\/o)$/;
/** "No subs" beside a part is no word about the part. */
const ABOUT_SUBS = /^(?:subs?|substitut\w{0,8}|equals?|equivalents?)$/;
/** What tells one item from the next, whatever it is called. So does a word like "cogged", and "water heater" does not. */
const TELLS_APART: ReadonlySet<string> = new Set(["fact", "brand", "part"]);

/** What people live and work in: "Bluebird Apartments, 24 units" names the job. */
const PREMISES = /\b(?:apartments?|apts|condos?|condominiums?|town ?homes?|town ?houses?|villas?|estates?|manor|village|schools?|hospital|hotel|motel|inn|plaza|church|towers?|complex|subdivision|duplex(?:es)?|senior living|assisted living|lofts?|flats|residences?|commons|clinic|dorms?|dormitory)\b/;

export class LineFinder {
  private readonly stretches: StretchFinder;
  private readonly tables: TableFinder;
  private readonly grouper: Grouper;
  private readonly weigher: Weigher;
  /** Reads words that were taken out of the page, too. */
  private readonly apart: Weigher;
  private found: Found[] = [];
  private place = 0;
  /** What the rows below stand under. */
  private heading: Piece | null = null;
  /** Rows that stand above others like a heading, and the lines below them. */
  private headed: { groups: Group[]; drafts: Draft[]; open: boolean }[] = [];
  /** "2 each of the following:" */
  private each: Reading | null = null;
  /** "Please take off the following:" */
  private off: LeftOff | null = null;
  /** What the words before took back, for "and the HOM250" behind it. */
  private taken: Taken | null = null;
  /** "6 units", and the word for one of them while a list of what each gets goes on. */
  private several: Several | null = null;
  private per: string | null = null;
  private eager = false;
  /** Rows a table shows with a count of nought, or a form with none where others have one. */
  readonly empty: { row: TextRow; reason: string }[] = [];
  /** What no line, change or price speaks of. */
  readonly unused: { group: Group; prose: boolean; item?: Item }[] = [];
  /** Where money is spoken of that is no price of a line. */
  readonly money: Span[] = [];
  /** Prices on rows of their own that no line took: "need to be at 17.40" below an empty row. */
  readonly strays: Price[] = [];

  constructor(
    private readonly text: string,
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    matcher: Matcher,
    private readonly claimed: (at: number) => boolean,
  ) {
    this.stretches = new StretchFinder(reader, index, claimed);
    this.tables = new TableFinder(text, reader.atoms);
    this.grouper = new Grouper(text, reader, index, claimed);
    this.weigher = new Weigher(reader, index, matcher, claimed);
    this.apart = new Weigher(reader, index, matcher, () => false);
  }

  /**
   * Everything asked for or changed in some rows, in the order it was written.
   * `eager` takes goods nobody here has heard of without a word that asks for them.
   */
  find(rows: TextRow[], eager = false): Found[] {
    this.eager = eager;
    this.found = [];
    this.heading = this.each = this.several = this.per = this.off = this.taken = null;
    this.headed = [];
    const blocks = this.tables.blocks(rows);
    blocks.forEach((block, i) => {
      if ("table" in block) return this.table(block.table);
      const next = blocks[i + 1];
      this.loose(block.rows, next !== undefined && "table" in next && next.table.header !== null);
    });
    this.multiply();
    this.unheaded();
    return this.found;
  }

  /** "Wire nuts" above "4 QO120" heads nothing. It is one more thing they want. */
  private unheaded() {
    for (const { groups, drafts } of this.headed) {
      const items = drafts.flatMap(({ piece }) => piece.answer.match?.item ?? []);
      const tokens = groups.flatMap((group) => group.tokens);
      if (items.length > 0 && !items.some((item) => describes(tokens, item, this.index, this.reader.atoms))) for (const group of groups) this.unused.push({ group, prose: false });
    }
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
      if ("draft" in one && !one.draft.per && one.draft.spare) addSpares(one.draft);
      if (!("draft" in one) || !one.draft.per) continue;
      const { draft } = one;
      if (several?.word !== draft.per) draft.changed ??= `This is for one ${draft.per}. They do not say how many there are.`;
      else if (draft.shared) draft.shared = forAll(draft.shared, several);
      else draft.piece = { ...draft.piece, reading: forAll(draft.piece.reading, several) };
      if (draft.spare) addSpares(draft);
    }
  }

  private drafts = () => this.found.flatMap((one) => ("draft" in one ? [one.draft] : []));
  /** What stands above, as far up as anybody looks back. */
  private above = (): Piece[] => this.found.slice(-LOOK_BACK).flatMap((one) => ("draft" in one ? [one.draft.piece] : []));

  private draft = (piece: Piece, more: Partial<Draft> = {}): Draft => ({ piece, shared: null, notes: [], place: this.place, changed: null, leftOff: this.off ?? this.enough(piece), riddle: null, per: this.per, ...more });

  /** "Par 4, have 4": there is nothing to send. */
  private enough({ reading: { enough } }: Piece): Draft["leftOff"] {
    if (!enough) return null;
    const { atoms, raw } = this.reader;
    const [start, end] = [atoms[enough[0]].start, atoms[enough[1] - 1].end];
    return { start, end, text: raw.slice(start, end), how: "marked" };
  }

  private lastDraft(): Draft | null {
    const last = this.found.findLast((one) => "draft" in one);
    return last && "draft" in last ? last.draft : null;
  }

  /** What some words say by themselves, wherever they stand. */
  reads(range: Range): Piece {
    return this.apart.weigh([range], null);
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
    let points = false;
    stretches.forEach((whole, i) => {
      const stretch = this.pastGroup(whole);
      this.place++;
      // "Returns:" and an empty row still speaks of what comes next.
      const above = stretch.opens && !points ? null : mood;
      const written = this.text.slice(this.reader.atoms[stretch.from].start, this.reader.atoms[stretch.to - 1].end);
      points = headsOthers(written) || (written.endsWith(":") && stretch.to - stretch.from <= SHORT_HEADING);
      let ordered: ReadonlySet<Item> | null = null;
      const groups = this.grouper.groups(stretch, above, () => (ordered ??= new Set(this.drafts().flatMap(({ piece }) => piece.answer.match?.item ?? []))));
      mood = (groups.findLast((group) => !group.cue) ?? groups.at(-1))?.asked ?? null;
      // "The contactor burnt up" is why they ask. Only "you shorted us:" speaks of what stands below it.
      if (mood === false && ((above !== false && !points && !this.pointsDown(stretch)) || THE_LIST.test(written))) mood = null;
      if (stretch.opens && (under > 0 || this.off)) {
        this.heading = this.each = this.per = this.off = null;
        for (const heading of this.headed) heading.open = false;
      }
      if (groups.length > 0 && groups.every((group) => !group.denies && onlyRulesOut(group.tokens, this.index))) return this.ruleOut(groups, Math.max(1, under));
      const next = stretches[i + 1];
      const [start, end] = [this.reader.atoms[stretch.from].start, this.reader.atoms[stretch.to - 1].end];
      const heads = next && !next.opens ? headsList(this.text, start, end) : null;
      if (heads) {
        this.off = { ...heads, text: this.reader.raw.slice(heads.start, heads.end), how: "taken-back" };
        mood = null;
        under = 0;
        return;
      }
      const noted = next && !next.opens ? countUnlessNoted(written) : null;
      if (noted !== null) {
        this.each = { ...NO_QUANTITY, qty: noted, prior: FIRM, each: true };
        under = 0;
        return;
      }
      if (this.counts(groups, this.text.slice(start, end), start)) return;
      const isClosing = under > 0 && (!next || next.opens) && SPEAKS_OF_ALL.test(this.reader.atoms[stretch.from].text) && this.isRemark(groups);
      if (isClosing || this.isHeading(stretch, groups, next)) {
        const heading = this.about(groups.flatMap((group) => group.tokens));
        // "All copper sweat" on the last row is about the rows above it.
        if (isClosing) for (const draft of this.drafts().slice(-under)) draft.piece = underHeading(draft.piece, heading, this.weigher);
        else {
          this.heading = heading;
          for (const one of this.headed) one.open = false;
          if (!written.endsWith(":")) this.headed.push({ groups, drafts: [], open: true });
        }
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
      const known = this.found.length;
      under += this.sentences(groups, stretch.prose, titled, listed);
      this.looseMoney(stretch, groups);
      const heading = this.headed.at(-1);
      if (heading?.open) heading.drafts.push(...this.found.slice(known).flatMap((one) => ("draft" in one ? [one.draft] : [])));
    });
  }

  /** "Need to be at 17.40" and nothing else on a row is for the line above it. Behind an empty row nobody says which it is for. */
  private looseMoney({ from, to, opens }: Stretch, groups: Group[]) {
    const { atoms } = this.reader;
    const tokens = this.reader.tokens(from, to);
    if (tokens.some(({ kind, value }) => kind === "unknown" && value.length > 2)) return;
    const taken = this.drafts().flatMap(({ piece: { price } }) => price?.value ?? []);
    const left = pricesIn(atoms, tokens, from, to).filter((price) => !price.mention && !taken.includes(price.value) && !this.claimed(price.used[0]));
    const last = this.lastDraft();
    if (left.length === 1 && groups.length === 0 && !opens && last && last.place === this.place - 1 && !last.piece.price) last.piece = { ...last.piece, price: elsewhere(left[0]) };
    else this.strays.push(...left);
  }

  /**
   * Hears how many there are of what a list is for one of: "2 rooftops, per
   * rooftop:". Answers whether that was all the words were for.
   */
  private counts(groups: Group[], said: string, from: number): boolean {
    const tokens = groups.flatMap((group) => group.tokens);
    const goods = tokens.some((token) => token.kind === "part") || groups.some((group) => group.names && this.weigher.weigh(group.ranges, null).answer.match);
    const kits = goods ? null : kitsIn(said);
    if (kits && (kits.forOne || speaksOfKits(this.text))) {
      if (kits.n !== null) this.several = { n: kits.n, word: kits.word, at: firstAfter(this.reader.atoms, from + kits.index), spare: false };
      if (kits.forOne) this.per = kits.word;
      return true;
    }
    const several = severalIn(tokens);
    const word = oneOf(tokens, several ?? this.several)?.word;
    if (several && (word || this.per === several.word || !this.several)) this.several = several;
    if (this.several && groups.some((group) => sparesIn(group.tokens) && moreIn(group.tokens) === null)) this.several = { ...this.several, spare: true };
    // "Tuesday list for Bluebird Apartments (24 units):" is a title.
    const heads = several !== null && !goods && (/:\s*$/.test(said) || PREMISES.test(said)) && !groups.some(({ asked, names }) => asked === true || names);
    if (!word || goods) return heads;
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
    // "3 rooftops: 2 A48 and 1 B68 each"
    const each = several !== null && severalIn(before) !== null && /^(?:each|apiece)$/.test(tokens.findLast(({ kind }) => kind !== "sign")?.value ?? "");
    const one = oneOf(before, several) ?? (each ? several : null);
    if (!one || before.some(({ kind }) => kind === "part")) return stretch;
    this.several = several;
    this.per = one.word;
    return { ...stretch, from: tokens[colon].next };
  }

  /** "No arc faults please", on a row of its own, is about the rows above it. */
  private ruleOut(groups: Group[], under: number) {
    for (const group of groups) this.unused.push({ group, prose: false });
    for (const draft of this.drafts().slice(-under)) {
      const { ranges, price, reading, loan, answer } = draft.piece;
      const again = this.weigher.weigh([...ranges, ...groups.flatMap((group) => group.ranges)], price, { reading, loan });
      if (again.answer.match?.item !== answer.match?.item) draft.piece = { ...again, rival: draft.piece.rival };
    }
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
    if (prose || tokens.length > 5 || tokens.some((token) => isPartNumber(token) || token.kind === "number") || !tokens.some(tells)) return false;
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
    let idle: "asked" | "said" | null = null;
    for (const [i, { group, piece: own }] of pieces.entries()) {
      if (group.cue) {
        const said = this.saidBy(group);
        const written = this.written(group);
        // "Keep the QO230, cancel the rest"
        const beside = pieces[i - 1]?.group.sentence === group.sentence && names(pieces[i - 1].piece) ? pieces[i - 1].piece : null;
        // "10 A48, already have the rest" in a list: the rest of those, and not of the list.
        const isOfThose = beside !== null && pieces[i - 1].group.asked !== true && countedBy(beside) >= HINTED && HAS_THE_REST.test(written);
        const kept = isOfThose ? null : beside;
        if (group.cue === "rest" && kept) {
          const words = { ...said, text: this.reader.raw.slice(said.start, said.end) };
          this.found.push({ change: { cue: "remove", piece: kept, back: false, all: false, taken: { which: { all: true, but: true }, bare: false, single: false, some: false, ahead: false, said: words } } });
          continue;
        }
        if (group.cue === "other" || group.cue === "aside" || group.cue === "rest") {
          this.found.push({ aside: said });
          continue;
        }
        // "Invoice should be under 200" sets no count.
        if (group.cue === "set" && !names(own) && MONEY_TALK.test(written)) continue;
        const taken = takenIn(this.reader.raw, this.text, said.start, said.end, group.cue, this.taken);
        if (group.cue === "remove" && idle && taken?.bare) {
          if (idle === "said") this.found.push({ aside: said });
          continue;
        }
        this.taken = taken;
        // "That" is the line right before it, and not one from the top of the page.
        const last = this.lastDraft();
        if (taken?.bare && last && last.place < this.place - 1) this.found.push({ aside: said });
        else this.found.push({ change: { cue: group.cue, piece: own, back: BACK.test(written), all: ALL.test(written), taken, said: { ...said, text: this.reader.raw.slice(said.start, said.end) }, unseen: isUnseen(this.text, said.start, said.end), denies: group.denies } });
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
        for (const draft of isOfEach(group.tokens) ? this.drafts().filter(({ place }) => place === spared.place) : [spared]) draft.spare = more;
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
      // "A48 and B52": what they ask of the one they ask of the other.
      const last = pieces[i - 1];
      const isNext = last !== undefined && group.asked !== false && isNextNumber(last.group.tokens, group.tokens) && asksFor(last.piece, last.group, prose);
      const asks = before ? group.asked !== false : (wanted || isNext || asksFor(piece, group, prose)) && !(titled && this.isTitle({ group, piece }));
      const words = this.saidBy(group);
      const isAsked = /^[^.!?\n]{0,40}\?/.test(this.text.slice(words.end, words.end + 42));
      // "This replaces PO 88121, please cancel that one": the number was read already, and is what they mean.
      const isTalk = isAsked || /^ [a-z0-9]/.test(this.text.slice(words.end, words.end + 2)) || group.tokens.length > 5 || group.tokens.some((token) => tells(token) || token.kind === "number");
      if (!leadsIn(this.text.slice(words.start, words.end))) idle = !asks && (names(piece) || (isTalk && countedBy(piece) < HINTED)) ? (isAsked || names(piece) ? "asked" : "said") : null;
      const inSentence = givers.filter(({ at, sentence }) => at !== i && sentence === group.sentence);
      const giver = inSentence.findLast(({ at }) => at < i) ?? inSentence[0];
      const shared = piece.reading.qty === null ? (before ? { ...before, unit: null } : (giver?.reading ?? this.each)) : null;
      const counted = countedBy(piece) >= HINTED || shared !== null;
      const container = group.asked === true && !asks && !counted && !group.names && this.lastDraft()?.piece.reading.qty === null ? containerIn({ ...piece, tokens: group.tokens }) : null;
      if (container) {
        this.found.push({ count: this.draft({ ...piece, reading: container }, { riddle: "They do not say what they want here. Ask what they need." }) });
      } else if (group.price && !counted && !names(piece)) {
        // "We paid 11.95 on the last wing" is about the line before it. "Med exp $ 5,000" on a row of its own is about something else.
        const last = this.lastDraft();
        const isOther = !isNamedPrice(this.reader.atoms, group.price) && group.tokens.some(({ kind, value }) => kind === "unknown" && value.length > 2);
        if (isOther) this.money.push(this.saidBy(group));
        else if (last && last.place >= this.place - 1) last.piece = { ...last.piece, price: last.piece.price ?? (last.place === this.place ? group.price : elsewhere(group.price)) };
      } else if (!counted && names(piece) && (prose || !asks) && (group.price || (prose && (insists(this.written(group)) || this.comesUpAgain(group, piece))) || (!asks && group.asked !== false && this.isClear(piece)))) {
        this.found.push({ mention: this.draft(piece), asks });
        if (!asks) this.unused.push({ group, prose, item: piece.answer.match?.item });
      } else if (!asks && names(piece) && this.isGoods(piece) && (group.asked === false || this.goesOn(pieces, i))) {
        this.found.push({ talk: this.draft(piece) });
        if (group.asked === false) this.unused.push({ group, prose, item: piece.answer.match?.item });
      } else if (asks) {
        const as = before && piece.reading.qty === null && before.qty !== null ? { changed: `${group.echo === null ? "No count of their own" : "Counted by the line before it"}, so ${before.qty} of these${group.echo === null ? " as well" : ""}.` } : {};
        this.found.push({ draft: this.draft(piece, { shared, per: this.perOne(group, groups, prose), ...as }) });
        kept++;
      } else if (countedBy(piece) >= FIRM && !names(piece) && (group.asked === true || piece.reading.prior >= LABELLED || this.isAfterTalk())) {
        this.found.push({ count: this.draft(this.pointedAt(group, piece), { riddle: "They do not say what they want here. Ask what they need." }), instead: NOW.test(this.written(group).toLowerCase()) });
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

  /** The groups around one in its sentence. A sentence without an end must not take forever. */
  private around(one: Group, groups: Group[]): { before: Group[]; after: Group[] } {
    const isHere = (group: Group) => group.sentence === one.sentence;
    const own = groups.indexOf(one);
    // One that was cut out of a longer group has that group around it.
    const k = own >= 0 ? own : groups.findIndex(({ tokens }) => tokens.length > 0 && tokens[tokens.length - 1].next > one.tokens[0].at);
    const next = own >= 0 ? k + 1 : Math.max(0, k);
    return { before: groups.slice(Math.max(0, k - BESIDE), next).filter(isHere), after: groups.slice(next, next + BESIDE).filter(isHere) };
  }

  /** What the count of a group is for one of: "each unit gets 4 of these, 12 of those". */
  private perOne(one: Group, groups: Group[], prose: boolean): string | null {
    const { tokens } = one;
    const known = severalIn(tokens) ?? this.several;
    const { before, after } = this.around(one, groups);
    const beside = known !== null && [...before, ...after].some(({ ranges }) => ranges.some(([from, to]) => from <= known.at && known.at < to));
    const own = oneOf(tokens, known, beside);
    // "One alarm per unit. We would also like 2 boxes of batteries.": the next sentence is about all of it again.
    if (own?.leads) this.per = own.word;
    else if (own) return own.word;
    else if (this.per && prose && ![...before, ...after].some((group) => oneOf(group.tokens, known))) this.per = null;
    if (this.per || !known) return this.per;
    // "4 QO120 and 2 QO230 for each of the three panels": the end of the sentence holds for its start.
    const later = after.map((group) => oneOf(group.tokens, known, beside));
    return later.find((per) => per?.forAll)?.word ?? null;
  }

  /** "Last time we got 50 QO120, this time 12" */
  private isAfterTalk(): boolean {
    const last = this.found.at(-1);
    return last !== undefined && "talk" in last && last.talk.place === this.place;
  }

  /** Whether what follows counts what they just spoke of: "Pressure switch, 30-50. Just 1.", "Need another." */
  private goesOn(pieces: Weighed[], i: number): boolean {
    const next = pieces[i + 1];
    return next !== undefined && !next.group.cue && next.group.asked !== false && countedBy(next.piece) >= FIRM && !names(next.piece);
  }

  /** Enough of a name to know what they speak of, if not which one. */
  private isGoods(piece: Piece): boolean {
    const { noun, detail, figures } = evidenceOf(piece);
    return this.isClear(piece) || (noun && detail) || figures > 1;
  }

  /** Known for what it is without a count. */
  private isClear({ answer, ask }: Piece): boolean {
    return answer.match !== null && answer.match.confidence >= TELLING && (ask.parts.length > 0 || ask.hasNoun);
  }

  /** "Please pull the QO230 and have it ready", with a line for it further up. */
  private comesUpAgain(group: Group, { answer }: Piece): boolean {
    const isSame = ({ piece, leftOff }: Draft) => !leftOff && piece.reading.qty !== null && piece.answer.match?.item === answer.match?.item;
    return answer.match !== null && /\b(?:the|those|these|that)\b/i.test(this.written(group)) && this.drafts().slice(-LOOK_BACK).some(isSame);
  }

  /** "2 of these": what follows the count stands for the item. */
  private pointedAt({ ranges }: Group, { reading }: Piece): Piece {
    const [rest] = without(ranges, reading.used).filter(([from]) => from >= (reading.used.at(-1)?.[1] ?? 0));
    return this.weigher.pointer(rest ?? ranges[0], reading);
  }

  /** From the first word of a group to its last. */
  private saidBy({ tokens }: Group): Span {
    const { atoms } = this.reader;
    return { start: atoms[tokens[0].at].start, end: atoms[tokens[tokens.length - 1].next - 1].end };
  }

  private written({ ranges }: Group): string {
    const { atoms, raw } = this.reader;
    return raw.slice(atoms[ranges[0][0]].start, atoms[ranges[ranges.length - 1][1] - 1].end);
  }

  private weighed(group: Group, prose: boolean): Weighed {
    const { ranges, tokens, price, denies } = group;
    // Behind "not the QO230" stands what is to go, and with the "not" it would be anything else.
    const goods = denies ? tokens.find(({ kind }) => kind === "part") : undefined;
    return { group, piece: this.weigher.weigh(goods ? without(ranges, [[tokens[0].at, goods.at]]) : ranges, price, { prose }) };
  }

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
      // Weighed again with every word more, a text that goes round in circles would never end.
      const isLong = last !== undefined && last.group.tokens.length > LONGEST_THING;
      const whole = last && !isLong && (this.isLoose(last, one) ? this.joined(last, one, prose) : this.described(last, one, prose));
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
    // "4 QO120 and a 40 amp two pole", "and a door closer": an article opens the next thing.
    if (before.counts >= FIRM && ((ONE_OF.test(group.tokens[0]?.value ?? "") && group.tokens.some(speaksOfGoods)) || countsPlainly(group.tokens))) return false;
    if (isNextNumber(before.tokens, group.tokens)) return false;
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
    // "4 QO130 6 QO130" is one number twice, and two counts.
    const isWhole = ({ counts, tokens }: Group) => counts >= FIRM && tokens.some(({ kind }) => kind === "part");
    if (isWhole(first.group) && isWhole(second.group)) return null;
    const whole = this.together(first, second, prose);
    const { match, quality } = whole.piece.answer;
    if (!match || quality < Math.max(SENSIBLE, first.piece.answer.quality - AS_GOOD)) return null;
    // "4 QO120 6 QO130": both halves are better off alone.
    return second.group.guessed && second.piece.answer.quality > quality + AS_GOOD ? null : whole;
  }

  /* ---------------------------------------------------------------- */
  /* Tables                                                            */
  /* ---------------------------------------------------------------- */

  /** The rows of an order form that nobody filled in: most of them, next to some that have a count. */
  private leftBlank(rows: TableRow[]): Set<TableRow> {
    for (const { cells } of rows) for (const { role, from, to } of cells) if ((role === "part" || role === "item") && to === from + 1) this.reader.asPart(from);
    const isNumbered = ({ cells }: TableRow) => cells.some(({ role, from, to }) => role === "part" || (role === "item" && this.reader.tokens(from, to).some(({ kind }) => kind === "part")));
    const isCounted = ({ cells }: TableRow) => cells.some(({ role }) => role === "qty");
    const [blank, counted] = [rows.filter((row) => isNumbered(row) && !isCounted(row)), rows.filter(isCounted)];
    return new Set(counted.length > 0 && blank.length >= FEWEST_BLANK && blank.length > counted.length ? blank : []);
  }

  private table({ rows, unit }: Table) {
    let last: Draft | null = null;
    const blank = this.leftBlank(rows);
    for (const one of rows) {
      const { row, cells } = one;
      this.place++;
      if (blank.has(one)) {
        this.empty.push({ row, reason: "Left blank on the form" });
        last = null;
        continue;
      }
      const named = cells.filter((cell) => cell.role === "part" || cell.role === "item");
      const quantity = this.quantityIn(cells, unit ?? null) ?? this.heldIn(cells);
      // "WD-40" alone in the row, under QTY because that column comes first.
      const strayed = named.length === 0 && quantity === null ? cells.filter(({ role }) => role === "qty") : [];
      const ranges = [...named, ...strayed].map((cell): Range => [cell.from, cell.to]);
      if (quantity === 0) {
        this.empty.push({ row, reason: "Quantity is zero" });
        continue;
      }
      if (ranges.length === 0) continue;
      const words = ranges.flatMap(([from, to]) => this.reader.tokens(from, to));
      if (!words.some((token) => tells(token) || token.kind === "unknown" || token.kind === "number")) continue;
      const price = this.priceOf(cells, quantity?.unit ?? null);
      const isApart = strayed.length > 0 && last?.piece.answer.match && words.some(({ kind }) => kind === "part") && !describes(words, last.piece.answer.match.item, this.index, this.reader.atoms);
      if (!quantity && last && !row.opens && !isApart && !cells.some((cell) => cell.role === "part")) {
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
      const { piece: line, ...beside } = this.withNotes(underHeading(piece, this.heading, this.weigher), cells.filter(({ role }) => role === "note"));
      last = this.draft({ ...line, rival: this.rivalIn(cells, line.reading) }, beside);
      this.found.push({ draft: last });
    }
  }

  /**
   * "A48 belt | cogged": what stands under Notes and tells one item from another is
   * about the goods. "For unit 3" is not. `beside` is what it says and no item of ours answers to.
   */
  private withNotes(piece: Piece, cells: Cell[]): Pick<Draft, "piece" | "notes" | "noted" | "beside"> {
    const { reader, index } = this;
    const notes = cells.map(({ from, to }): Range => [from, to]);
    const said = cells.flatMap(({ from, to, heading }) => {
      if ((heading !== undefined && !REMARKS.test(heading)) || IS_FOR.test(reader.atoms[from].text)) return [];
      const all = reader.tokens(from, to);
      const tokens = all.filter((token) => tells(token) && token.kind !== "code");
      if (tokens.length === 0 || all.some(({ value }) => ABOUT_SUBS.test(value))) return [];
      // "Not merv 8" is read whole, or the 8 is what they want.
      const denies = all.some(({ value }) => DENIES.test(value));
      return [{ from, to, tokens, denies, telling: denies ? [[from, to] as Range] : tokens.map((token): Range => [token.at, token.next]) }];
    });
    if (said.length === 0) return { piece, notes };
    const telling = said.flatMap((one) => one.telling);
    const whole = this.weigher.weigh([...piece.ranges, ...telling], piece.price, { reading: piece.reading });
    const { match, quality } = whole.answer;
    const isTrue = (item: Item) => said.some((one) => describes(one.tokens, item, index, reader.atoms) !== one.denies);
    if (match && quality >= SENSIBLE && isTrue(match.item)) return { piece: { ...whole, item: [...piece.item, ...telling] }, notes: without(notes, telling), noted: telling };
    // "Panel B" and "dryer" say where it goes, and "30 amp" beside a QO120 says something else.
    const [other] = said.filter((one) => askOf(one.tokens, reader.atoms, index).words.some(({ role, token }) => TELLS_APART.has(role) || (role === "feature" && token.means.some((meaning) => ASKED_FOR.has(meaning)))));
    if (!other || piece.answer.match === null) return { piece, notes };
    return { piece, notes, beside: reader.raw.slice(reader.atoms[other.from].start, reader.atoms[other.to - 1].end) };
  }

  /** What a second column of numbers says when it could be the counts as well. */
  private rivalIn(cells: Cell[], { qty }: Reading): number | null {
    const cell = cells.find(({ role }) => role === "rival");
    const other = cell && this.reader.tokens(cell.from, cell.to).find((token) => token.kind === "number");
    return other && other.n !== qty ? other.n : null;
  }

  /** "On hand 4, min 10, max 20" on a stock sheet without a column to order by. */
  private heldIn(cells: Cell[]): Reading | null {
    const said = cells.flatMap(({ role, heading, start, end }) => (role === "held" ? [`${heading} ${this.reader.raw.slice(start, end).trim()}`] : []));
    return said.length === 0 ? null : { ...NO_QUANTITY, ask: `Their sheet says ${said.join(", ")}, and not how many to order. How many do they need?` };
  }

  /** What the count column says: a reading, nought, or nothing. */
  private quantityIn(cells: Cell[], headed: Unit | null): Reading | 0 | null {
    const tokensOf = ({ from, to }: Cell) => this.reader.tokens(from, to).filter((token) => !this.claimed(token.at));
    const counts = cells.filter(({ role }) => role === "qty");
    const cell = counts.find((one) => tokensOf(one).some(({ kind }) => kind === "number")) ?? counts[0];
    if (!cell) return null;
    const tokens = tokensOf(cell);
    if (tokens.some((token) => token.kind === "number" && token.n === 0)) return 0;
    const reading = readingsOf(this.reader, tokens).find(({ qty }) => qty !== null);
    if (!reading) return null;
    const beside = reading.unit ? null : this.unitBeside(cells, cell, reading.used);
    // "4 | C" with nothing over it to say what the letter is.
    if (beside?.unsure) return { ...reading, prior: 100, used: [...reading.used, beside.used], ask: `They wrote “${beside.unsure}” beside the ${reading.qty}. Is that ${reading.qty} pieces, or ${reading.qty! * TIMES[beside.unit]!}?` };
    const unit = reading.unit ?? beside?.unit ?? headed;
    const used = beside ? [...reading.used, beside.used] : reading.used;
    // "2" and "DZ" are twenty-four pieces.
    if (unit === "DOZEN" || unit === "GROSS") return { ...reading, prior: 100, qty: reading.qty! * TIMES[unit]!, unit: "EA", used };
    if (isByLetter(unit) && reading.qty! >= PRICED_BY) {
      const letter = unit === "HUNDRED" ? "C" : "M";
      return { ...reading, prior: 100, unit: null, used, ask: `They wrote ${reading.qty} ${letter}. Is that ${reading.qty} in all, with a price by the ${unit === "HUNDRED" ? "hundred" : "thousand"}?` };
    }
    return { ...reading, prior: 100, unit, used };
  }

  /** The unit next to a count, whatever its column is called: "24 | BX", "24 | BX 9V BATTERY", "9V BATTERY BX | 24". */
  private unitBeside(cells: Cell[], count: Cell, counted: Range[]): { unit: Unit; used: Range; unsure?: string } | null {
    const { atoms } = this.reader;
    const at = cells.indexOf(count);
    const wordAt = (k: number) => (atoms[k]?.kind === "word" ? atoms[k].text : "");
    const last = count.to - 1;
    // The "dozen" of "1 dozen" has been counted.
    const own = last > count.from && !counted.some(([from, to]) => from <= last && last < to) ? printedUnit(wordAt(last)) : null;
    if (own) return { unit: own, used: [last, last + 1] };
    const beside = [cells[at + 1], cells[at - 1]].filter((cell) => cell !== undefined && cell.role !== "price");
    // "BX", "BX." and, in a column of units, "BX/12".
    // Under TYPE, PANEL or SIZE a C is no hundred.
    const mayCount = ({ role, heading }: Cell, word: string) => word.length > 1 || role === "unit" || heading === undefined;
    const isWhole = (cell: Cell) => cell.to > cell.from && (cell.role === "unit" || cell.to === cell.from + 1 || atoms[cell.from + 1].text === ".") && printedUnit(wordAt(cell.from)) !== null && mayCount(cell, wordAt(cell.from));
    // "200 | 1/2 EMT CONN | 62.00 | C": the price is for a hundred, and the count is not.
    const whole = beside.find(isWhole) ?? cells.find((cell) => cell.role === "unit" && isWhole(cell) && wordAt(cell.from).length > 1);
    if (whole) {
      const word = wordAt(whole.from);
      const unsure = word.length === 1 && whole.role !== "unit" ? this.reader.raw.slice(atoms[whole.from].start, atoms[whole.from].end) : undefined;
      return { unit: printedUnit(word)!, used: [whole.from, whole.to], unsure };
    }
    const [next, before] = [cells[at + 1], cells[at - 1]];
    if (next && next.to > next.from + 1 && next.role !== "price" && atoms[next.from + 1].gap > 0 && isShortUnit(wordAt(next.from)) && mayCount(next, wordAt(next.from))) return { unit: printedUnit(wordAt(next.from))!, used: [next.from, next.from + 1] };
    // An M at the end of "gloves nitrile M" is their size, and the "10 FT" of a pipe its length.
    const end = before ? before.to - 1 : -1;
    if (!before || end <= before.from || before.role === "price" || wordAt(end).length < 2 || !isShortUnit(wordAt(end))) return null;
    const unit = printedUnit(wordAt(end))!;
    return isMeasure(unit) && atoms[end - 1].kind === "number" ? null : { unit, used: [end, end + 1] };
  }

  /** "Lamp LED T8. Target price $7.45 each" in one cell. */
  private priceIn(ranges: Range[]): Price | null {
    const { atoms } = this.reader;
    const named = ranges.flatMap(([from, to]) => pricesIn(atoms, this.reader.tokens(from, to), from, to));
    return named.find(({ mention, used: [from, to] }) => !mention && to - from > 1) ?? null;
  }

  /** `counted` is the unit of the count: "5 C at 62.00" is 62.00 for a hundred. */
  private priceOf(cells: Cell[], counted: Unit | null): Price | null {
    const at = cells.findIndex(({ role }) => role === "price");
    if (at < 0) return null;
    const { from, to } = cells[at];
    const tokens = this.reader.tokens(from, to);
    const unitIn = (cell?: Cell) => (cell?.role === "unit" && cell.to > cell.from ? printedUnit(this.reader.atoms[cell.from].text) : null);
    const per = unitIn(cells[at + 1]) ?? [counted, ...cells.map(unitIn)].find(isByLetter) ?? null;
    const [named] = pricesIn(this.reader.atoms, tokens, from, to);
    if (named) return { ...named, mention: undefined, per: named.per ?? per };
    const number = tokens.find((token: Token) => token.kind === "number" && token.n > 0);
    return number ? { value: number.n, per, used: [number.at, number.next] } : null;
  }
}
