import { NO_QUANTITY, readingsOf, type Reading } from "@/lib/engine/amounts";
import { asksFor, countedBy, HINTED, TELLING } from "@/lib/engine/asking";
import type { CatalogIndex } from "@/lib/engine/book-index";
import { completed, underHeading } from "@/lib/engine/borrow";
import type { Change, Changeable } from "@/lib/engine/changes";
import type { Matcher } from "@/lib/engine/match";
import { names, Weigher, without, type Piece } from "@/lib/engine/pieces";
import { pricesIn, type Price } from "@/lib/engine/prices";
import type { TextRow } from "@/lib/engine/rows";
import { FIRM, Grouper, type Group, type Range } from "@/lib/engine/segments";
import { StretchFinder, type Stretch } from "@/lib/engine/stretches";
import { TableFinder, type Cell, type Table } from "@/lib/engine/tables";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, tells } from "@/lib/engine/traits";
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
}

export type Found =
  | { draft: Draft }
  | { change: Change }
  /** Goods they speak of without a count: "they have hom120 at 4.55". `asks` when it would do as a line by itself. */
  | { mention: Draft; asks: boolean }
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
    matcher: Matcher,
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

  private pieces = () => this.found.flatMap((one) => ("draft" in one ? [one.draft.piece] : []));

  private draft = (piece: Piece, more: Partial<Draft> = {}): Draft => ({ piece, shared: null, notes: [], place: this.place, changed: null, riddle: null, ...more });

  private lastDraft(): Draft | null {
    const last = this.found.findLast((one) => "draft" in one);
    return last && "draft" in last ? last.draft : null;
  }

  /** "Same as last time": a line that only somebody who was there can fill in. */
  pointer([from, to]: Range, riddle: string): Draft {
    return this.draft(this.weigher.pointer([from, to], NO_QUANTITY), { riddle });
  }

  /** What some tokens say, read as a heading. */
  private about(tokens: Token[]): Piece | null {
    const telling = tokens.filter(tells);
    return telling.length > 0 ? this.weigher.weigh([[telling[0].at, telling[telling.length - 1].next]], null) : null;
  }

  /* ---------------------------------------------------------------- */
  /* Lists and sentences                                               */
  /* ---------------------------------------------------------------- */

  private loose(rows: TextRow[]) {
    const stretches = this.stretches.find(rows);
    let under = 0;
    let mood: boolean | null = null;
    stretches.forEach((stretch, i) => {
      this.place++;
      const above = stretch.opens ? null : mood;
      const groups = this.grouper.groups(stretch, above);
      mood = groups.at(-1)?.asked ?? null;
      // "The contactor burnt up" is why they ask. Only "you shorted us:" speaks of what stands below it.
      if (mood === false && above !== false && !this.pointsDown(stretch)) mood = null;
      if (stretch.opens && under > 0) this.heading = this.each = null;
      if (this.isHeading(stretch, groups, stretches[i + 1])) {
        this.heading = this.about(groups.flatMap((group) => group.tokens));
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

  private pointsDown({ from, to }: Stretch): boolean {
    const { atoms } = this.reader;
    return atoms[to - 1].text === ":" || atoms.slice(from, to).some(({ text }) => /^(?:following|these|this|below)$/.test(text));
  }

  /** A row that names what the rows below are about: "QO breakers:", "EMT FITTINGS". */
  private isHeading({ to, prose }: Stretch, groups: Group[], next: Stretch | undefined): boolean {
    if (!next || groups.some((group) => group.counts > 0 || group.cue)) return false;
    if (this.reader.atoms[to - 1].text === ":") return true;
    if (groups.some((group) => group.asked)) return false;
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
    const pieces = this.merged(groups.map((group) => ({ group, piece: this.weigher.weigh(group.ranges, group.price, { prose }) })), prose);
    pieces.forEach((one, i) => {
      if (one.group.cue) return;
      const beside = [pieces[i - 1], pieces[i + 1]].filter((other) => other?.group.sentence === one.group.sentence).map((other) => other.piece);
      one.piece = completed(one.piece, { colon: this.about(one.group.heading), heading: this.heading, beside, above: this.pieces() }, this.weigher, prose);
    });

    let kept = 0;
    for (const [i, { group, piece }] of pieces.entries()) {
      if (group.cue) {
        this.found.push({ change: { cue: group.cue, piece, back: /\b(?:that|it|those|actually|no|instead)\b/i.test(this.written(group)) } });
        continue;
      }
      const asks = asksFor(piece, group, prose);
      const gives = (other: Weighed) => other.group.sentence === group.sentence && other.piece.reading.each && other.piece.reading.qty !== null;
      // "10 each of A and B, and 4 each of C and D"
      const giver = pieces.slice(0, i).findLast(gives) ?? pieces.slice(i + 1).find(gives);
      const shared = piece.reading.qty === null ? (giver?.piece.reading ?? this.each) : null;
      const counted = countedBy(piece) >= HINTED || shared !== null;
      if (group.price && !counted && !names(piece)) {
        // "We paid 11.95 on the last wing" is about the line before it.
        const last = this.lastDraft();
        if (last && last.place >= this.place - 1) last.piece = { ...last.piece, price: last.piece.price ?? (last.place === this.place ? group.price : elsewhere(group.price)) };
      } else if (!counted && prose && names(piece) && (group.price || (!asks && group.asked !== false && this.isClear(piece)))) {
        this.found.push({ mention: this.draft(piece), asks });
      } else if (asks) {
        this.found.push({ draft: this.draft(piece, { shared }) });
        kept++;
      } else if (countedBy(piece) >= FIRM && !names(piece) && group.asked === true) {
        this.found.push({ count: this.draft(this.pointedAt(group, piece), { riddle: "They do not say what they want here. Ask what they need." }) });
      }
    }
    return kept;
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

  /** "QO120, square d breaker" was cut in two, and reads better as one. So does "2 35/5 440 oval caps". */
  private merged(pieces: Weighed[], prose: boolean): Weighed[] {
    const kept: Weighed[] = [];
    for (const one of pieces) {
      const last = kept.at(-1);
      const whole = last && this.isLoose(last, one) ? this.joined(last, one, prose) : null;
      if (whole) kept[kept.length - 1] = whole;
      else kept.push(one);
    }
    return kept;
  }

  /** Whether a piece may still belong to the one before it. */
  private isLoose({ group: before, piece }: Weighed, { group }: Weighed): boolean {
    if (before.cue || group.cue || !piece.answer.match) return false;
    if (group.guessed) return before.counts >= FIRM;
    const parts = group.tokens.filter((token) => token.kind === "part");
    // "10 siemens 20a singles. q120": the number of what was just asked for.
    if (parts.length > 0) return group.counts === 0 && group.tokens.length < 4 && !before.tokens.some((token) => token.kind === "part");
    return group.counts < FIRM && before.sentence === group.sentence;
  }

  private joined({ group: before, piece }: Weighed, { group, piece: more }: Weighed, prose: boolean): Weighed | null {
    const ranges = [...before.ranges, ...group.ranges];
    const whole = this.weigher.weigh(ranges, before.price ?? group.price, { prose });
    const { match, quality } = whole.answer;
    if (!match || quality < Math.max(SENSIBLE, piece.answer.quality - AS_GOOD)) return null;
    // "4 QO120 6 QO130": both halves are better off alone.
    if (group.guessed && more.answer.quality > quality + AS_GOOD) return null;
    return { piece: whole, group: { ...before, ranges, tokens: [...before.tokens, ...group.tokens], counts: Math.max(before.counts, group.counts) } };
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
      last = this.draft(underHeading(piece, this.heading, this.weigher), { notes });
      this.found.push({ draft: last });
    }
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
