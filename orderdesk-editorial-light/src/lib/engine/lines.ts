import { NO_QUANTITY, readingsOf, type Reading } from "@/lib/engine/amounts";
import type { CatalogIndex } from "@/lib/engine/book-index";
import type { Change, Changeable } from "@/lib/engine/changes";
import type { Matcher } from "@/lib/engine/match";
import { lentBy, lentByItem, Weigher, type Loan, type Piece } from "@/lib/engine/pieces";
import { pricesIn, type Price } from "@/lib/engine/prices";
import type { TextRow } from "@/lib/engine/rows";
import { Grouper, type Group, type Range } from "@/lib/engine/segments";
import { StretchFinder, type Stretch } from "@/lib/engine/stretches";
import { TableFinder, type Cell, type Table } from "@/lib/engine/tables";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, tells } from "@/lib/engine/traits";

/** Finds the lines of a request in its rows, whether they stand in a table, a list or a sentence. */

export interface Draft extends Changeable {
  /** Position of the row or sentence it came from, to know who its neighbours are. */
  place: number;
  /** A count said once for several things: "3 each of QO120, QO130 and QO230". */
  shared: Reading | null;
  /** Atoms of the remarks around it. */
  notes: Range[];
}

export type Found = { draft: Draft } | { change: Change };

/** Good enough to stand without help from its neighbours. */
const CLEAR = 80;
/** How much of our certainty is left after taking words from there. */
const TRUST = { sentence: 0.95, heading: 0.97, same: 0.88, above: 0.88 };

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
  /** Rows a table shows with a count of nought. */
  readonly empty: TextRow[] = [];

  constructor(
    text: string,
    private readonly reader: Reader,
    index: CatalogIndex,
    private readonly matcher: Matcher,
    private readonly claimed: (at: number) => boolean,
  ) {
    this.stretches = new StretchFinder(reader, index, claimed);
    this.tables = new TableFinder(text, reader.atoms);
    this.grouper = new Grouper(text, reader, index, claimed);
    this.weigher = new Weigher(reader, index, matcher, claimed);
  }

  /** Everything asked for or changed in some rows, in the order it was written. */
  find(rows: TextRow[]): Found[] {
    this.found = [];
    this.heading = this.each = null;
    for (const block of this.tables.blocks(rows)) {
      if ("table" in block) this.table(block.table);
      else this.loose(block.rows);
    }
    return this.found;
  }

  private drafts = () => this.found.flatMap((one) => ("draft" in one ? [one.draft] : []));

  /* ---------------------------------------------------------------- */
  /* Lists and sentences                                               */
  /* ---------------------------------------------------------------- */

  private loose(rows: TextRow[]) {
    const stretches = this.stretches.find(rows);
    let under = 0;
    stretches.forEach((stretch, i) => {
      this.place++;
      const groups = this.grouper.groups(stretch);
      if (stretch.opens && under > 0) this.heading = this.each = null;
      if (this.isHeading(stretch, groups, stretches[i + 1])) {
        const about = groups.flatMap((group) => group.tokens).filter(tells);
        this.heading = about.length > 0 ? this.weigher.weigh([[about[0].at, about[about.length - 1].next]], null) : null;
        under = 0;
        return;
      }
      const each = this.eachOf(groups);
      if (each) {
        this.each = each;
        under = 0;
        return;
      }
      under += this.sentences(groups, stretch.prose);
    });
  }

  /** A row that names what the rows below are about: "QO breakers:", "EMT FITTINGS". */
  private isHeading({ to, prose }: Stretch, groups: Group[], next: Stretch | undefined): boolean {
    if (!next || groups.some((group) => group.counts || group.cue)) return false;
    if (this.reader.atoms[to - 1].text === ":") return true;
    const tokens = groups.flatMap((group) => group.tokens);
    if (prose || tokens.length > 5 || tokens.some((token) => token.kind === "part" || token.kind === "number") || !tokens.some(tells)) return false;
    const below = this.reader.tokens(next.from, next.to);
    return below.some(isCount) && !tokens.some((token) => token.kind === "fact" && below.length < 3);
  }

  /** "2 each of the following:" */
  private eachOf(groups: Group[]): Reading | null {
    if (groups.length !== 1 || groups[0].tokens.some((token) => tells(token) || token.kind === "unknown")) return null;
    const [reading] = readingsOf(this.reader, groups[0].tokens);
    return reading.each && reading.qty !== null ? reading : null;
  }

  /** Reads the groups of one stretch and keeps those that ask for something. Answers how many. */
  private sentences(groups: Group[], prose: boolean): number {
    let pieces = groups.map((group) => ({ group, piece: this.weigher.weigh(group.ranges, group.price, { prose }) }));
    pieces = this.merged(pieces, prose);
    pieces.forEach((one, i) => {
      const beside = [pieces[i - 1], pieces[i + 1]].filter((other) => other?.group.sentence === one.group.sentence).map((other) => other.piece);
      one.piece = this.helped(one.piece, one.group, beside, prose);
    });

    let kept = 0;
    for (const { group, piece } of pieces) {
      if (group.cue) {
        const text = this.reader.raw.slice(this.reader.atoms[group.ranges[0][0]].start, this.reader.atoms[group.ranges[group.ranges.length - 1][1] - 1].end);
        this.found.push({ change: { cue: group.cue, piece, back: /\b(?:that|it|those|actually|no|instead)\b/i.test(text) } });
        continue;
      }
      if (!this.asksFor(piece, group, prose, pieces.length)) continue;
      const giver = pieces.find((other) => other.group.sentence === group.sentence && other.piece.reading.each && other.piece.reading.qty !== null);
      const shared = piece.reading.qty === null ? (giver?.piece.reading ?? this.each) : null;
      this.add(piece, shared);
      kept++;
    }
    return kept;
  }

  private add(piece: Piece, shared: Reading | null = null, notes: Range[] = []) {
    this.found.push({ draft: { piece, shared, notes, place: this.place, changed: null } });
  }

  /** "QO120, square d breaker" was cut in two, and reads better as one. */
  private merged(pieces: { group: Group; piece: Piece }[], prose: boolean) {
    const kept: { group: Group; piece: Piece }[] = [];
    for (const one of pieces) {
      const last = kept.at(-1);
      const alone = one.group.counts || one.group.cue || one.group.tokens.some((token) => token.kind === "part");
      if (last && !alone && !last.group.cue && last.group.sentence === one.group.sentence && last.piece.answer.match) {
        const ranges = [...last.group.ranges, ...one.group.ranges];
        const whole = this.weigher.weigh(ranges, last.group.price ?? one.group.price, { prose });
        if (whole.answer.match && whole.answer.quality >= Math.max(60, last.piece.answer.quality - 3)) {
          last.piece = whole;
          last.group = { ...last.group, ranges, tokens: [...last.group.tokens, ...one.group.tokens] };
          continue;
        }
      }
      kept.push(one);
    }
    return kept;
  }

  /** Fills in what a line leaves out from the words around it. */
  private helped(piece: Piece, group: Group, beside: Piece[], prose: boolean): Piece {
    if (piece.ask.parts.length > 0 || piece.answer.quality >= CLEAR || group.cue || piece.ask.words.length === 0) return piece;
    const loans: Loan[] = [];
    const offer = (giver: Piece | null | undefined, from: string, trust: number) => {
      if (!giver) return;
      const tokens = giver.ask.parts.length > 0 ? lentByItem(giver, piece) : lentBy(giver, piece);
      if (tokens.length > 0) loans.push({ tokens, from, trust });
    };
    if (group.heading.length > 0) {
      const { heading } = group;
      offer(this.weigher.weigh([[heading[0].at, heading[heading.length - 1].next]], null), "the words before the colon", TRUST.heading);
    }
    offer(this.heading, "the heading", TRUST.heading);
    for (const other of beside) offer(other, "the same sentence", TRUST.sentence);
    const earlier = this.drafts().map((draft) => draft.piece);
    const nouns = new Set(piece.answer.match?.item.nouns ?? piece.answer.others[0]?.item.nouns ?? []);
    offer(earlier.findLast((other) => other.answer.match && [...other.answer.match.item.nouns].some((noun) => nouns.has(noun))), "a line above", TRUST.same);
    offer(earlier.at(-1), "the line above", TRUST.above);

    let best = piece;
    for (const loan of loans) {
      const helped = this.weigher.weigh(group.ranges, group.price, { loan, prose });
      const quality = (one: Piece) => one.answer.quality * (one.loan?.trust ?? 1);
      if (helped.answer.match && quality(helped) > quality(best) + 8) best = helped;
    }
    return best;
  }

  /** Whether a piece really asks for goods, or only mentions them. */
  private asksFor({ ask, answer, reading, tokens }: Piece, { asked, counts }: Group, prose: boolean, among: number): boolean {
    const counted = reading.qty !== null && reading.prior >= 45;
    const words = ask.words.filter(({ role }) => role !== "support");
    if (words.length === 0) return false;
    const known = words.some(({ role }) => role !== "unknown" && role !== "number" && role !== "feature");
    if (asked === false) return false;
    if (prose && asked === null && !counted) return false;
    if (answer.match) return counted || ask.parts.length > 0 || known;
    if (known) return counted || (!prose && ask.hasNoun);
    // Something we have never heard of. It is a line when it is counted like one.
    const spelled = tokens.some((token) => token.kind === "code" || (token.kind === "unknown" && token.value.length > 2));
    if (!spelled) return false;
    if (prose) return reading.qty !== null && reading.prior >= (among > 1 ? 45 : 60) && asked === true;
    return counted || (counts && reading.qty !== null) || tokens.some((token) => token.kind === "code" && token.value.length > 3);
  }

  /* ---------------------------------------------------------------- */
  /* Tables                                                            */
  /* ---------------------------------------------------------------- */

  private table({ rows }: Table) {
    let last: Draft | null = null;
    for (const { row, cells } of rows) {
      this.place++;
      const named = cells.filter((cell) => cell.role === "part" || cell.role === "item");
      const ranges = named.map((cell): Range => [cell.from, cell.to]);
      const quantity = this.quantityIn(cells);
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
        const about = words.filter(tells);
        this.heading = about.length > 0 ? this.weigher.weigh(ranges, null) : null;
        continue;
      }
      const reading = quantity ?? NO_QUANTITY;
      let piece = this.weigher.weigh(ranges, price, { reading });
      if (this.heading && piece.ask.parts.length === 0 && piece.answer.quality < CLEAR) {
        const tokens = lentBy(this.heading, piece);
        const helped = this.weigher.weigh(ranges, price, { reading, loan: { tokens, from: "the heading", trust: TRUST.heading } });
        if (helped.answer.quality > piece.answer.quality + 8) piece = helped;
      }
      this.add(piece, null, notes);
      last = this.drafts().at(-1)!;
    }
  }

  /** What the count column says: a reading, nought, or nothing. */
  private quantityIn(cells: Cell[]): Reading | 0 | null {
    const cell = cells.find(({ role }) => role === "qty");
    if (!cell) return null;
    const tokens = this.reader.tokens(cell.from, cell.to).filter((token) => !this.claimed(token.at));
    if (tokens.some((token) => token.kind === "number" && token.n === 0)) return 0;
    const reading = readingsOf(this.reader, tokens).find(({ qty }) => qty !== null);
    if (!reading) return null;
    const unit = cells.filter(({ role }) => role === "unit").flatMap(({ from, to }) => this.reader.tokens(from, to)).find((token) => token.unit)?.unit;
    return { ...reading, prior: 100, unit: reading.unit ?? unit ?? null };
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
