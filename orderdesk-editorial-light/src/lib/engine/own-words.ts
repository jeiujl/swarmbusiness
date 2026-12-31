import { FILLER } from "@/lib/engine/markup";
import { isWeakKey, type PartHit, type PartNumbers } from "@/lib/engine/part-numbers";
import { APART, atomize, bare, NEW_BLOCK, NEW_ROW, plain, SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { Reader } from "@/lib/engine/tokens";
import { unitOf } from "@/lib/engine/units";
import type { Sku, Span } from "@/lib/types";

/**
 * Words that say which item it is because they stand like that in our catalog.
 *
 * A quote of ours that comes back, an order form, a price list with counts beside
 * it: what we call an item tells which one it is, word for word. Read like anybody
 * else's words, "WATER PANEL HUMIDIFIER 10 FITS 110/220/500" is full of counts and
 * the "CS/12" behind a filter is a case of it. And "RACO 192" is a box and no
 * hundred and ninety-two of them.
 */

/** Words that stand for an item, and are read as one word. */
export interface Named extends Span {
  hits: PartHit[];
}

export interface OwnWordsRead {
  /** The text, as long as before, with what says nothing new painted over and one long word for each name. */
  text: string;
  /** In the order they stand in. */
  named: Named[];
}

interface Branch<T> {
  next: Map<string, Branch<T>>;
  /** What is called exactly this. */
  ends: T[];
}

/** From one atom up to another. */
interface Stretch {
  from: number;
  to: number;
}

interface Description extends Stretch {
  items: number[];
  /** A narrow column cut it off, so only a number beside it can tell which one it is. */
  cut: boolean;
}

interface OwnNumber extends Stretch {
  hits: PartHit[];
  /** Up to four figures, which are a count to everybody else. */
  weak: boolean;
}

interface Maker {
  brand: string;
  /** "Watts" behind a count, "BRK", "L.H. Dottie": read as something else when nobody says better. */
  misread: boolean;
}

/** "BREAKER 1P" is what anybody would write. */
const FEWEST = 4;
/** This much of a description, in characters, is ours and no accident. */
const CUT_AT = 20;
/** How far from a description its number may stand, in atoms: the maker, the unit, the count and a price. */
const BESIDE = 24;
/** Atoms in the longest part number. */
const LONGEST = 24;
/** Signs between a number and the maker or the description next to it. */
const SIGNS_BETWEEN = 3;
const PART_SIGNS = new Set(["-", "/", ".", "+", "_"]);
/** As sure as a part number. */
const SURE = 98;
/** Stands for words that are read as one. No word of the trade, and no word at all. */
const ONE_WORD = "z";

const branch = <T>(): Branch<T> => ({ next: new Map(), ends: [] });

function grow<T>(root: Branch<T>, atoms: Atom[], end: T) {
  let at = root;
  for (const { text } of atoms) {
    if (!at.next.has(text)) at.next.set(text, branch());
    at = at.next.get(text)!;
  }
  at.ends.push(end);
}

export class OwnWords {
  private readonly descriptions = branch<number>();
  private readonly makers = branch<Maker>();

  constructor(
    private readonly skus: Sku[],
    private readonly parts: PartNumbers,
  ) {
    skus.forEach(({ description }, item) => {
      const atoms = atomize(plain(description));
      if (atoms.length >= FEWEST) grow(this.descriptions, atoms, item);
    });
    for (const brand of new Set(skus.flatMap((sku) => [sku.brand, ...sku.replaces.map((other) => other.brand)]))) {
      const atoms = atomize(plain(brand));
      if (atoms.length > 0) grow(this.makers, atoms, { brand, misread: isMisread(brand) });
    }
  }

  /** Takes the output of plain(), and its atoms. Null when nothing in it stands in our catalog like that. */
  read(text: string, atoms: Atom[]): OwnWordsRead | null {
    const page = new Page(text, atoms);
    const found = this.descriptionsIn(atoms);
    const open = found.filter((one, i) => !this.withNumber(page, one, found[i - 1]?.to ?? 0, found[i + 1]?.from ?? atoms.length));
    for (const one of open) this.alone(page, one);
    this.byMaker(page, found);
    return page.read();
  }

  /** "QO120 | BREAKER 1P 20A 120/240V | EA | 12": the number is on the row, and the words only repeat it. */
  private withNumber(page: Page, one: Description, after: number, before: number): boolean {
    const row = page.rowOf(one);
    const [from, to] = [Math.max(row.from, one.from - BESIDE, after), Math.min(row.to, one.to + BESIDE, before)];
    const own = [...this.numbers(page.atoms, from, one.from), ...this.numbers(page.atoms, one.to, to)].filter((number) => isOf(number, one));
    if (own.length === 0) return false;
    this.pair(page, one, own.reduce((best, number) => (distance(one, number) < distance(one, best) ? number : best)));
    return true;
  }

  private pair(page: Page, one: Description, number: OwnNumber) {
    page.take(number);
    page.paint(one);
    const own = number.hits.filter(({ item }) => one.items.includes(item));
    // "35" would be a count, and two makers have an SS1, if our words for it did not stand beside them.
    if (number.weak || own.length < number.hits.length) page.name(number, own);
  }

  /** A description with no number of its own on the row. */
  private alone(page: Page, one: Description) {
    const { atoms } = page;
    const row = page.rowOf(one);
    // "QO130 BREAKER 1P 20A": the number of one and the words of another. That is for a person to see.
    const beside = [...this.numbers(atoms, Math.max(row.from, one.from - BESIDE), one.from), ...this.numbers(atoms, one.to, Math.min(row.to, one.to + BESIDE))];
    if (beside.some((number) => !number.weak && !page.isTaken(number))) return;
    const number = this.numberNextRow(page, one, row);
    if (number) {
      this.pair(page, one, number);
      // The two rows are one.
      if (number.to <= one.from) page.join(row.from);
      else page.join(row.to);
    } else if (!one.cut) page.name(one, one.items.map((item) => ({ item, kind: "words", brand: this.skus[item].brand, printed: this.skus[item].description, how: "exact", sure: SURE })));
  }

  /** Its number on the row above, or below when it has a row to itself. */
  private numberNextRow({ atoms, rowOf }: Page, one: Description, row: Stretch): OwnNumber | null {
    const opens = atoms.slice(row.from, one.from).every(({ text }) => text === ">");
    const alone = opens && row.to === one.to;
    const numberIn = (at: number): OwnNumber | null => {
      const beside = rowOf({ from: at, to: at + 1 });
      const number = this.numbers(atoms, Math.max(beside.from, beside.to - 2 * BESIDE), beside.to).find((other) => isOf(other, one));
      if (!number || alone) return number ?? null;
      // "QO120 2" over "BREAKER 1P 20A 120/240V  4": each of the rows has a count of its own.
      const counted = atoms.slice(beside.from, beside.to).some(({ kind }, i, all) => {
        const isList = i === 0 && /^[.)]$/.test(all[1]?.text ?? "");
        return kind === "number" && !isList && (beside.from + i < number.from || beside.from + i >= number.to);
      });
      return counted ? null : number;
    };
    const above = opens && row.from > 0 && atoms[row.from].gap === NEW_ROW ? numberIn(row.from - 1) : null;
    return above ?? (alone && atoms[row.to]?.gap === NEW_ROW ? numberIn(row.to) : null);
  }

  /** "RACO 192", "12 Watts 1156F": a maker next to a number of that maker's. */
  private byMaker(page: Page, found: Description[]) {
    const { atoms } = page;
    for (let at = 0; at < atoms.length; at++) {
      if (!this.makers.next.has(atoms[at].text) || !opensWord(atoms, at)) continue;
      const one = walk(this.makers, atoms, at).whole;
      if (!one || page.isTaken(one)) continue;
      const row = page.rowOf(one);
      const isOwn = ({ hits }: OwnNumber) => hits.some((hit) => one.ends.some(({ brand }) => brand === hit.brand));
      const behind = pastSigns(atoms, one.to, row.to);
      const ahead = pastSignsBefore(atoms, one.from, row.from);
      const number =
        this.numbers(atoms, behind, Math.min(row.to, behind + LONGEST)).find((other) => other.from === behind && isOwn(other)) ??
        this.numbers(atoms, Math.max(row.from, ahead - LONGEST), ahead).find((other) => other.to === ahead && isOwn(other));
      const described = found.some((words) => (words.from === behind || words.to === ahead) && words.items.some((item) => one.ends.some(({ brand }) => brand === this.skus[item].brand)));
      if (!number && !described) continue;
      if (one.ends.every(({ misread }) => misread)) page.paint(one);
      if (number?.weak && number.from === behind && !page.isTaken(number) && isNumber(page, number, one, row)) {
        page.take(number);
        page.name(number, number.hits.filter((hit) => one.ends.some(({ brand }) => brand === hit.brand)));
      }
      at = one.to - 1;
    }
  }

  private descriptionsIn(atoms: Atom[]): Description[] {
    const found: Description[] = [];
    for (let at = 0; at < atoms.length; at++) {
      if (!this.descriptions.next.has(atoms[at].text) || !opensWord(atoms, at)) continue;
      const { whole, to, here } = walk(this.descriptions, atoms, at);
      const one = whole ? { from: at, to: whole.to, items: whole.ends, cut: false } : cutOff(atoms, at, to, here);
      if (!one) continue;
      found.push(one);
      at = one.to - 1;
    }
    return found;
  }

  /** Every number of ours between two atoms. */
  private numbers(atoms: Atom[], from: number, to: number): OwnNumber[] {
    const found: OwnNumber[] = [];
    for (let at = from; at < to; at++) {
      if (atoms[at].kind === "sign" || !opensWord(atoms, at) || (at > 0 && atoms[at].gap === TOUCHING && PART_SIGNS.has(atoms[at - 1].text))) continue;
      const number = this.numberAt(atoms, at, to);
      if (!number) continue;
      found.push(number);
      at = number.to - 1;
    }
    return found;
  }

  private numberAt(atoms: Atom[], at: number, to: number): OwnNumber | null {
    let key = "";
    let best: OwnNumber | null = null;
    for (let j = at; j < to && j < at + LONGEST; j++) {
      const { kind, gap, text } = atoms[j];
      if (j > at && gap > SPACED) break;
      if (kind === "sign") {
        if (PART_SIGNS.has(text)) continue;
        break;
      }
      key += bare(text);
      if (!this.parts.begins(key)) break;
      const [after, next] = [atoms[j + 1], atoms[j + 2]];
      if (after?.gap === TOUCHING && (after.kind !== "sign" || (PART_SIGNS.has(after.text) && next?.gap === TOUCHING && next.kind !== "sign"))) continue;
      const hits = this.parts.find(key);
      if (hits) best = { from: at, to: j + 1, hits, weak: isWeakKey(key) };
    }
    return best;
  }
}

/** What is read, and what becomes of its words. */
class Page {
  private readonly paints: (Span & { by: string })[] = [];
  private readonly named: Named[] = [];
  private readonly taken: Stretch[] = [];

  constructor(
    private readonly text: string,
    readonly atoms: Atom[],
  ) {}

  /** From the first atom of the row a stretch starts in to the last of the one it ends in. */
  rowOf = ({ from, to }: Stretch): Stretch => {
    while (from > 0 && this.atoms[from].gap < NEW_ROW) from--;
    while (to < this.atoms.length && this.atoms[to].gap < NEW_ROW) to++;
    return { from, to };
  };

  /** A number that says which item some words are about. It is no other item's. */
  take = (number: Stretch) => this.taken.push(number);
  isTaken = (one: Stretch) => this.taken.some(({ from, to }) => one.from < to && from < one.to);

  private spanOf = ({ from, to }: Stretch): Span => ({ start: this.atoms[from].start, end: this.atoms[to - 1].end });

  paint(one: Stretch) {
    this.paints.push({ ...this.spanOf(one), by: FILLER });
  }

  /** Takes out the break in front of an atom, and the marks of a quoted message behind it. */
  join(at: number) {
    let to = at;
    while (this.atoms[to].text === ">") to++;
    this.paints.push({ start: this.atoms[at - 1].end, end: this.atoms[to].start, by: FILLER });
  }

  name(one: Stretch, hits: PartHit[]) {
    const span = this.spanOf(one);
    this.paints.push({ ...span, by: ONE_WORD });
    this.named.push({ ...span, hits });
  }

  read(): OwnWordsRead | null {
    if (this.paints.length === 0) return null;
    let text = "";
    let done = 0;
    for (const { start, end, by } of this.paints.sort((a, b) => a.start - b.start)) {
      const words = this.text.slice(Math.max(start, done), end);
      // Tabs hold the columns of a table.
      text += this.text.slice(done, Math.max(start, done)) + (by === FILLER ? words.replace(/[^\t]/g, FILLER) : by.repeat(words.length));
      done = Math.max(done, end);
    }
    return { text: text + this.text.slice(done), named: this.named.sort((a, b) => a.start - b.start) };
  }
}

/** Whether a word starts at an atom, and not in the middle of "QO120" or "PLUG-ON". */
const opensWord = (atoms: Atom[], at: number): boolean => at === 0 || atoms[at].gap > TOUCHING || atoms[at - 1].kind === "sign";
const closesWord = (atoms: Atom[], to: number): boolean => to >= atoms.length || atoms[to].gap > TOUCHING || atoms[to].kind === "sign";

/** Follows the words from an atom on as far as somebody uses them, over the break of a row too. */
function walk<T>(root: Branch<T>, atoms: Atom[], from: number): { whole: (Stretch & { ends: T[] }) | null; to: number; here: Branch<T> } {
  let here = root;
  let whole: (Stretch & { ends: T[] }) | null = null;
  let at = from;
  for (; at < atoms.length; at++) {
    const { gap, text } = atoms[at];
    if (at > from && gap === NEW_BLOCK) break;
    let word = at;
    if (at > from && gap === NEW_ROW) while (atoms[word]?.text === ">") word++;
    const next = here.next.get(atoms[word]?.text ?? "");
    if (!next) {
      // A spreadsheet writes 1/2" as 1/2"" in its file.
      if (at > from && text === '"' && gap === TOUCHING && atoms[at - 1].text === '"') continue;
      break;
    }
    at = word;
    here = next;
    if (here.ends.length > 0 && closesWord(atoms, at + 1)) whole = { from, to: at + 1, ends: here.ends };
  }
  return { whole, to: at, here };
}

/** "BREAKER 1P 20A 120/240V 10KAIC PLUG-O", where the column was too narrow. */
function cutOff(atoms: Atom[], from: number, at: number, here: Branch<number>): Description | null {
  if (at === from) return null;
  const stops = (to: number) => to >= atoms.length || atoms[to].gap >= APART;
  const begun = !stops(at) && stops(at + 1) ? [...here.next].filter(([text]) => text.startsWith(atoms[at].text)).map(([, next]) => next) : [];
  const to = begun.length > 0 ? at + 1 : at;
  if (!stops(to) || atoms[to - 1].end - atoms[from].start < CUT_AT) return null;
  return { from, to, items: (begun.length > 0 ? begun : [here]).flatMap(allUnder), cut: true };
}

const allUnder = ({ ends, next }: Branch<number>): number[] => [...ends, ...[...next.values()].flatMap(allUnder)];

const isOf = ({ hits }: OwnNumber, { items }: Description): boolean => hits.some(({ item }) => items.includes(item));
const distance = (one: Stretch, other: Stretch): number => (other.to <= one.from ? one.from - other.to : other.from - one.to);

/** The next atom that is no sign, a few signs on at most. */
function pastSigns(atoms: Atom[], at: number, end: number): number {
  let to = at;
  while (to < end && to - at < SIGNS_BETWEEN && atoms[to].kind === "sign") to++;
  return to;
}

function pastSignsBefore(atoms: Atom[], at: number, start: number): number {
  let to = at;
  while (to > start && at - to < SIGNS_BETWEEN && atoms[to - 1].kind === "sign") to--;
  return to;
}

/** "Aprilaire 10 water panels" may be ten of them. "6 Aprilaire 10" and "RACO 192, 25 ea" are not. */
function isNumber({ atoms }: Page, number: Stretch, maker: Stretch, row: Stretch): boolean {
  const others = atoms.slice(row.from, row.to).filter(({ kind }, i) => kind === "number" && (row.from + i < maker.from || row.from + i >= number.to));
  if (others.length > 0) return true;
  const after = atoms[number.to];
  return atoms[number.from].text.length > 2 && !(after && after.gap <= SPACED && after.kind === "word" && unitOf(after.text));
}

/** Whether the reader takes a maker's name for something else, with a count in front of it. */
function isMisread(brand: string): boolean {
  const reader = new Reader(`12 ${brand}`, null);
  const tokens = reader.tokens(0, reader.atoms.length);
  return tokens.length !== 2 || tokens[1].kind !== "brand";
}
