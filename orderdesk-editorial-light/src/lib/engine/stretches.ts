import { readingsOf } from "@/lib/engine/amounts";
import { withoutAsides } from "@/lib/engine/asides";
import type { CatalogIndex } from "@/lib/engine/book-index";
import { cueIn } from "@/lib/engine/changes";
import { FILLER } from "@/lib/engine/markup";
import { isPlate, type TextRow } from "@/lib/engine/rows";
import { GOES_ON } from "@/lib/engine/segments";
import { SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import type { Reader, Token } from "@/lib/engine/tokens";
import { isCount, namesGoods, spokenWords, tells } from "@/lib/engine/traits";

/**
 * Turns rows into stretches: what is read as one. A row of a list is a stretch,
 * and so is a paragraph that was wrapped over six rows. List numbers and bullets
 * are taken off on the way, so that "3. 12 QO120" asks for twelve.
 */

export interface Stretch {
  /** Atoms, past any bullet or list number. */
  from: number;
  to: number;
  /** Sentences, as against a row of a list. */
  prose: boolean;
  /** An empty row stands above it. */
  opens: boolean;
  indent: number;
}

interface Shape extends Stretch {
  row: TextRow;
  marked: boolean;
  /** Starts with how many. */
  counts: boolean;
  /** Says how many anywhere. */
  counted: boolean;
  /** Nothing on the row but a number, as when a spreadsheet is pasted cell by cell. */
  lone: boolean;
  names: boolean;
}

const BULLETS = new Set(["\u2022", "-", "*", "+", "~", "=", ">", "o"]);
/** A row that ends in one of these goes on below. */
const OPEN_END = new Set([",", "and", "or", "of", "with", "for", "the", "a", "an", "to", "&", "-", "+", "/", "x", "by", "@", "y", "de", "con", "plus"]);

/** "Just send a roll" asks for something else than the row above. */
const ASKS_ANEW = /^\W{0,3}(?:(?:and|also|just|please|pls|then|oh|ok|can you|could you)[ ,]{1,2}){0,3}(?:send|need|get|give|grab|add|throw|include|quote|order|bring|necesito|mandame) /;
/** What a shop writes below the goods, about the sale and not about them. */
const OF_THE_SALE =
  /^\W{0,3}(?:sold|shipped|ships?|fulfilled|delivered|deliver(?:y)?|arriv(?:es|ing|al)|returns?|returnable|gift|seller|condition|attn|attention|hold|(?:first|second|third|next|last|final) (?:release|shipment|drop|delivery|half))\b/;
/** "All copper sweat" says something about every row above it, and not about the last. */
export const SPEAKS_OF_ALL = /^(?:all|everything|both|these|those|they)\b/;

type Form = "firm" | "loose";

interface RowNumber {
  value: number;
  /** The atom behind it. */
  next: number;
  form: Form;
  /** "4)" and "item 4" count rows also when 3 is missing. "#12" may be a wire. */
  isPlain: boolean;
}

/** The numbers a customer gave the rows of a list: "1)", "2.", "Item 30". One alone counts nothing. */
export function rowNumbers(atoms: Atom[], rows: TextRow[]): Set<number> {
  const numbers = new Set<number>();
  let run: number[] = [];
  const close = () => {
    if (run.length > 1) run.forEach((n) => numbers.add(n));
    run = [];
  };
  let isFirm = true;
  for (const row of rows) {
    const found = row.to > row.from ? rowNumber(atoms, row) : null;
    // "1  QO120  10" has no more than a gap behind its number.
    const isRow = found !== null && (found.form === "firm" || atoms[found.next].gap > SPACED);
    if (!isRow) continue;
    const { value, form } = found;
    if (value <= (run.at(-1) ?? 0) || (form === "firm") !== isFirm || (form !== "firm" && value !== (run.at(-1) ?? 0) + 1)) close();
    isFirm = form === "firm";
    if (isFirm || value === (run.at(-1) ?? 0) + 1) run.push(value);
  }
  close();
  return numbers;
}

/** A number at the start of a row that may only be counting rows: "1.", "2)", "#3", "4". */
function rowNumber(atoms: Atom[], { from, to }: TextRow): RowNumber | null {
  let at = from;
  const labelled = /^(?:item|line|ln|pos)$/.test(atoms[at].text);
  if (labelled) at++;
  const hash = atoms[at]?.text === "#";
  if (hash) at++;
  const wrapped = atoms[at]?.text === "(";
  if (wrapped) at++;
  const number = atoms[at];
  if (at >= to || number.kind !== "number" || !/^(?:\d{1,3}|0\d{3,4})$/.test(number.text)) return null;
  const mark = at + 1 < to ? atoms[at + 1] : null;
  const closed = mark !== null && mark.gap === TOUCHING && /^[.):]$/.test(mark.text);
  if (wrapped && !closed) return null;
  let next = closed ? at + 2 : at + 1;
  const dashed = !closed && mark !== null && mark.text === "-";
  if (dashed) next++;
  // "1)A48 x2"
  if (next >= to || (atoms[next].gap < SPACED && !(closed && !wrapped && mark.text === ")"))) return null;
  // Nobody orders 010 or 0001 of anything.
  const padded = /^0\d/.test(number.text);
  return { value: Number(number.text), next, form: (closed && !wrapped) || hash || labelled || padded ? "firm" : "loose", isPlain: (closed && !wrapped && !hash) || labelled };
}

function bulletEnd(atoms: Atom[], { from, to }: TextRow): number {
  const [first, second, third] = atoms.slice(from, Math.min(to, from + 3));
  if (first.text === "[" && (second?.text === "]" || third?.text === "]")) return from + (second.text === "]" ? 2 : 3);
  // "a)" and "b."
  if (first.kind === "word" && first.text.length === 1 && second && /^[).]$/.test(second.text) && second.gap === TOUCHING && third && third.gap >= SPACED) return from + 2;
  if (!BULLETS.has(first.text) || !second) return from;
  return first.text === "o" && second.gap === SPACED && second.kind !== "number" ? from : from + 1;
}

/** "No 230s" and "no more 230s" below a line are about all of them. */
const NO_MORE = /^\W{0,3}(?:no|not)(?: more)?(?: any| the| those)? \d{2,4}'?s\b/;

export class StretchFinder {
  constructor(
    private readonly reader: Reader,
    private readonly index: CatalogIndex,
    private readonly claimed: (at: number) => boolean,
  ) {}

  find(rows: TextRow[]): Stretch[] {
    const starts = this.starts(rows);
    const shapes = rows.map((row, i) => this.shape(row, starts[i]));
    const stretches: Shape[] = [];
    for (let i = 0; i < shapes.length; ) {
      let end = i + 1;
      // "This is off the nameplate:" and a blank row before what it says.
      const isBelow = (k: number) => isPlate(shapes[k].row) && /:$/.test(shapes[k - 1].row.text);
      while (end < shapes.length && (!shapes[end].opens || isBelow(end))) end++;
      stretches.push(...this.joined(shapes.slice(i, end)));
      i = end;
    }
    return stretches;
  }

  private tokens(from: number, to: number): Token[] {
    return this.reader.tokens(from, to).filter((token) => !this.claimed(token.at));
  }

  /** Where each row starts once its bullet or list number is off. */
  private starts(rows: TextRow[]): number[] {
    const { atoms } = this.reader;
    const numbers = rows.map((row) => rowNumber(atoms, row));
    // 010, 020, 030 as a purchasing system numbers its rows.
    const step = numbers.find((number) => number?.form === "firm")?.value === 10 ? 10 : 1;
    const follows = (i: number, j: number) => numbers[i]?.form === numbers[j]?.form && numbers[j]?.value === (numbers[i]?.value ?? NaN) + step;
    let last = NaN;
    const starts = rows.map((row, i) => {
      const number = numbers[i];
      if (number?.form !== "firm") return bulletEnd(atoms, row);
      const isNext = number.isPlain && number.value > last && number.value - last < 10 * step;
      if (number.value !== 1 && !follows(i - 1, i) && !follows(i, i + 1) && !isNext) return row.from;
      last = number.value;
      return number.next;
    });
    // "1 QO120 12", "2 QO130 6", "3 ..." count rows only when every row says how many some other way. So do "10 4 QO120", "20 2 QO130", "30 ...".
    for (let i = 0; i < rows.length; i++) {
      const first = numbers[i];
      if (first?.form !== "loose" || (first.value !== 1 && first.value !== 10)) continue;
      let end = i + 1;
      while (numbers[end]?.form === "loose" && numbers[end]!.value === first.value * (end - i + 1)) end++;
      const run = Array.from({ length: end - i }, (_, k) => i + k);
      const spare = (k: number) => readingsOf(this.reader, this.tokens(numbers[k]!.next, rows[k].to))[0].prior >= 78;
      if (run.length > 2 && run.every(spare)) for (const k of run) starts[k] = numbers[k]!.next;
    }
    return starts;
  }

  private shape(row: TextRow, from: number): Shape {
    const { atoms } = this.reader;
    const tokens = this.tokens(from, row.to);
    // "A 30 amp disconnect, the old one is dead" is a row of a list all the same.
    const said = withoutAsides(row.text);
    const spoken = spokenWords(said);
    const [first, second] = tokens.filter((token) => token.kind !== "sign" && token.kind !== "chat");
    const starts = (token: Token | undefined) => token !== undefined && (isCount(token) || token.unit === "FT" || token.loose || (token.kind === "number" && token.spoken));
    const counted = tokens.some((token) => isCount(token) || token.unit === "FT");
    return {
      row, from, to: row.to, opens: row.opens, indent: this.indentOf(row),
      // "Typing this with gloves on."
      prose: spoken > 2 || (spoken > 1 && row.text.length > 30) || (!counted && row.text.endsWith(".") && tokens.filter(({ kind, at }) => kind === "chat" && said[atoms[at].start - row.start] !== " ").length > 2),
      marked: from > row.from,
      counts: starts(first) || (first?.kind === "unit" && starts(second)),
      counted,
      lone: tokens.length < 4 && tokens.filter(({ kind }) => kind === "number").length === 1 && counted && !tokens.some((token) => tells(token) || token.kind === "unknown"),
      names: tokens.some((token) => namesGoods(token, this.index)),
    };
  }

  /** Words painted over at the start of a row do not set it in. */
  private indentOf({ start, indent }: TextRow): number {
    const painted = this.reader.text.slice(start - indent, start).indexOf(FILLER);
    return painted < 0 ? indent : painted;
  }

  /** Joins the rows of one block that belong together. */
  private joined(shapes: Shape[]): Shape[] {
    if (this.isParagraph(shapes)) return [{ ...shapes[0], to: shapes[shapes.length - 1].to, prose: true }];
    const cells = shapes.filter((shape) => shape.lone).length;
    if (cells > 1) return this.pastedByCell(shapes);
    const joined: Shape[] = [];
    let last: Shape | null = null;
    for (const shape of shapes) {
      const current = joined.at(-1);
      if (current && last && this.continues(current, last, shape)) {
        current.to = shape.to;
        current.prose ||= shape.prose;
        current.counted ||= shape.counted;
        current.names ||= shape.names;
      } else joined.push({ ...shape });
      last = shape;
    }
    return joined;
  }

  /** Text wrapped at a fixed width: no row could have taken the first word of the next. */
  private isParagraph(shapes: Shape[]): boolean {
    if (shapes.length < 2 || !shapes[0].prose || shapes.some((shape) => shape.marked)) return false;
    const width = Math.max(...shapes.map(({ row }) => row.text.length));
    if (width < 45) return false;
    return shapes.slice(1).every(({ row }, i) => shapes[i].row.text.length + 1 + row.text.split(" ", 1)[0].length > width - 3);
  }

  private continues(current: Shape, last: Shape, next: Shape): boolean {
    if (ASKS_ANEW.test(next.row.text) || NO_MORE.test(next.row.text) || OF_THE_SALE.test(next.row.text)) return false;
    if (isPlate(next.row)) return current.names || isPlate(last.row);
    if (next.marked || SPEAKS_OF_ALL.test(next.row.text) || (cueIn(next.row.text) !== null && !OPEN_END.has(this.reader.atoms[last.to - 1].text))) return false;
    if (current.lone && next.names && !next.counted) return !GOES_ON.has(this.reader.atoms[next.row.from].text);
    if (next.lone) return current.names && !current.counted;
    const end = this.reader.atoms[last.to - 1].text;
    if (OPEN_END.has(end) && (current.prose || !next.counts)) return true;
    if (current.prose && last.row.text.length > 55 && !next.counts && !next.names) return true;
    if (next.counts || next.prose || !(current.counted || current.names) || current.prose) return false;
    // A description that ran on: set in deeper, or with nothing in it that names a thing.
    const deeper = next.indent > current.indent + (current.marked ? 1 : 0);
    // "A 40 amp two pole" below "4 QO120" is the next thing.
    if (!deeper && /^\W{0,3}(?:an?|another|una?|otr[oa]) /.test(next.row.text)) return false;
    return deeper || (!next.names && !next.counted && !/:$/.test(next.row.text) && !/:$/.test(last.row.text));
  }

  /** One cell to a row: 12, QO120, 20A breaker, 6, QO130 and so on. */
  private pastedByCell(shapes: Shape[]): Shape[] {
    const countFirst = shapes[0].lone;
    const joined: Shape[] = [];
    let open = false;
    for (const shape of shapes) {
      const current = joined.at(-1);
      if (current && open && !(countFirst && shape.lone)) {
        current.to = shape.to;
        if (!countFirst && shape.lone) open = false;
      } else {
        joined.push({ ...shape });
        open = countFirst || !shape.lone;
      }
    }
    return joined;
  }
}
