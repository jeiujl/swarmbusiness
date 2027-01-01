import { figureAt, gasOf, namedFactAt, plugShapeAt, stagesAt, SUPPLIES, type Current } from "@/lib/engine/figures";
import { isNumberWord, isProperFraction, runsIntoFraction, saidNumber } from "@/lib/engine/numbers";
import { isWeakKey, type PartHit, type PartNumbers } from "@/lib/engine/part-numbers";
import { APART, atomize, bare, NEW_ROW, plain, SPACED, TOUCHING, type Atom } from "@/lib/engine/text";
import { isMeasure, ouncesIn, unitOf, type Unit } from "@/lib/engine/units";
import {
  attribute,
  isEveryday,
  isFiller,
  meaningsOf,
  misspeltPhraseAt,
  numberKey,
  phraseAt,
  singular,
  type Meaning,
} from "@/lib/engine/words";

/**
 * Turns atoms into tokens: a part number, a measured number, a trade word, a
 * bare number that may be a quantity, a word that says nothing.
 */

export type TokenKind =
  | "part"
  /** Letters and figures that belong together but are no part number of ours: "T8", "F32T8". */
  | "code"
  /** Something measured or named: "20 amp", "black", "3/4\"". */
  | "fact"
  | "word"
  | "brand"
  | "number"
  | "unit"
  /** Says nothing about an item. */
  | "chat"
  | "unknown"
  | "sign"
  /** A phone number, a date, an address on the web. */
  | "skip";

export interface Token {
  kind: TokenKind;
  /** First atom, and the one after the last. */
  at: number;
  next: number;
  /** What it may stand for. An item explains it by answering to any one of these. */
  means: Meaning[];
  /** Canonical writing. */
  value: string;
  /** What a number counts. NaN when it cannot be a count. */
  n: number;
  /** The unit behind a number ("12 ea", "200'"), or the one a word names. */
  unit: Unit | null;
  /** The atom after that unit. */
  unitNext: number;
  /** Written in words: "two". */
  spoken: boolean;
  /** "1 1/4", which may also be one of size 1/4. */
  loose: boolean;
  hits: PartHit[];
  /** How something damaged was read: "breakr" as "breaker". */
  read: string | null;
  /** What stands there, when it was read as something else. */
  wrote: string | null;
  /** Which kind of volts a fact is about, when it says. */
  current?: Current;
}

/** What the reader has to know about the book it reads for. */
export interface Knowledge {
  parts: PartNumbers;
  /** Whether any item answers to a meaning. */
  answers: (meaning: Meaning) => boolean;
  correct: (word: string) => string | null;
}

export const codeKey = (text: string): Meaning => `c:${bare(text)}`;
/** All-figure part numbers under five digits are read as numbers that may also be a part. */
export const shortPartKey = (key: string): Meaning => `p:${key}`;

const PART_SIGNS = new Set(["-", "/", ".", "+", "_"]);
/** Single letters that carry on from a figure: 10/3 w/g, 12x, 3/4s. */
const TAILS = new Set(["w", "g", "x", "s"]);

/** In front of these, "one" counts. Behind any other word it stands for the thing itself: "the stem mount one". */
const COUNTING = new Set(["need", "want", "get", "just", "only", "send", "take", "give", "have", "plus", "and", "or", "add", "order", "quote", "grab", "make", "qty", "x"]);
const AFTER_ONE = new Set(["with", "that", "for", "in", "on", "is", "and", "or", "from", "to", "at", "you", "we", "i"]);

/** Two or three rows of a short list, in atoms. */
const NEARBY = 12;
/** Free of these is no property of goods. */
const NO_PART_OF_GOODS = /^(?:toll|duty|hassle|worry|risk|error)$/;
/** Letters a count may run straight on from: "x12", "qty4". */
const COUNT_MARKS = new Set(["x", "qty", "cant", "ea", "pcs", "of", "need"]);

/** Families people spell out in front of the number: "homeline 220". */
const SPELLED_OUT: Record<string, string> = { homeline: "HOM", homelite: "HOM" };

/** More letters than this in a row spell no part number. */
const SPELLED = 8;
/** Letters the way a voicemail writes them down: "queue oh one twenty". */
const LETTER_NAMES: Record<string, string> = {
  bee: "B", cee: "C", see: "C", dee: "D", eff: "F", gee: "G", aitch: "H", jay: "J", kay: "K", el: "L", ell: "L", em: "M", en: "N",
  oh: "O", pee: "P", queue: "Q", cue: "Q", are: "R", ess: "S", tee: "T", tea: "T", you: "U", vee: "V", ex: "X", why: "Y", zee: "Z",
};

/** What follows the type of a copper pipe: "3/4 L copper", "10 sticks 1/2 M". */
const COPPER_BEHIND = /^(?:copper|cu|pipe|pipes|tube|tubes|tubing|hard|soft|sticks?|[,;.)])$/;

/** Between a count and the part number it counts: "2 ea 5462", "(3) 5460", "2 x 5462". */
const COUNT_LINKS = new Set(["ea", "each", "pc", "pcs", "x", "-", ")", "of", "the"]);
/** Gauges sold by the reel: "12-500 thhn". */
const WIRE = new Set([6, 8, 10, 12, 14, 16, 18]);
const PHONE = /^(?:1-)?(?:[2-9]\d{2}-)?[2-9]\d{2}-\d{4}$/;
/** Nobody asks for thousands of what they have just counted. */
const PART_FROM = 1000;

const PRONOUNS = new Set(["i", "we", "you", "he", "she", "they", "it", "someone", "somebody", "anyone", "anybody", "that", "this", "who"]);

const near = (atom: Atom | undefined, gap: number): atom is Atom => atom !== undefined && atom.gap <= gap;

/** The atom after a run of touching letters, figures and the signs that join them. */
export function clusterEnd(atoms: Atom[], at: number): number {
  let j = at + 1;
  while (near(atoms[j], TOUCHING)) {
    if (atoms[j].kind !== "sign") j++;
    else if (PART_SIGNS.has(atoms[j].text) && near(atoms[j + 1], TOUCHING) && atoms[j + 1].kind !== "sign") j += 2;
    else break;
  }
  return j;
}

const startsCluster = (atoms: Atom[], at: number) =>
  at === 0 || atoms[at].gap > TOUCHING || (atoms[at - 1].kind === "sign" && !PART_SIGNS.has(atoms[at - 1].text));

/** Letters a scanner or a tired hand puts where a figure belongs. */
const FIGURE_FOR: Record<string, string> = { o: "0", i: "1", l: "1", s: "5", b: "8", z: "2" };

const figuresFor = (text: string) => text.replace(/[oilsbz]/g, (ch) => FIGURE_FOR[ch]);

/** "2oa" as "20a", "l5" as "15". Only letters next to a figure, or to one just put right. */
export function figuresRestored(text: string): string {
  const chars = [...text];
  const isFigure = (i: number) => chars[i] >= "0" && chars[i] <= "9";
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < chars.length; i++) {
      if (FIGURE_FOR[chars[i]] && (isFigure(i - 1) || isFigure(i + 1))) chars[i] = FIGURE_FOR[chars[i]];
    }
  }
  return chars.join("");
}

/** How sure a number of three figures makes us by itself. */
const BY_CHANCE = 85;
/** Between two things on one row. */
const PARTS_ROWS = /^(?:[,;/&+|]|and|plus)$/;
/** What stands in front of a number and says what it is: "item # 2123", "- 2123", "need your 2123". */
const NAMES_NUMBER = /^(?:[-*•#.]|items?|parts?|pn|p|n|no|nos|number|numbers|num|cat|catalog|sku|model|mfr|mfg|need|want|also|get|send|quote|order|qty|quantity|the|your|our)$/;

export class Reader {
  readonly atoms: Atom[];
  readonly text: string;
  private readonly read = new Map<number, Token>();

  constructor(
    readonly raw: string,
    private readonly book: Knowledge | null,
    private readonly skips: Map<number, number> = new Map(),
    text = plain(raw),
    atoms = atomize(text),
    /** Atoms that stand for an item, because our catalog says the same. */
    private readonly named: Map<number, PartHit[]> = new Map(),
  ) {
    this.text = text;
    this.atoms = atoms;
  }

  /** The tokens from one atom up to another. */
  tokens(from: number, to: number): Token[] {
    const tokens: Token[] = [];
    for (let at = from; at < to; ) {
      const token = this.token(at);
      tokens.push(token);
      at = token.next;
    }
    return tokens;
  }

  token(at: number): Token {
    const known = this.read.get(at);
    if (known) return known;
    const token = this.fresh(at);
    if (token.read) token.wrote ??= this.written(at, token.next);
    this.read.set(at, token);
    return token;
  }

  private make(kind: TokenKind, at: number, next: number, more: Partial<Token> = {}): Token {
    return {
      kind, at, next, means: [], value: this.atoms[at].text, n: NaN, unit: null, unitNext: next,
      spoken: false, loose: false, hits: [], read: null, wrote: null, ...more,
    };
  }

  private fresh(at: number): Token {
    const skip = this.skips.get(at);
    if (skip) return this.make("skip", at, skip);
    const own = this.named.get(at);
    if (own) return this.make("part", at, at + 1, { value: this.written(at, at + 1).replace(/\s+/g, " "), hits: own });
    const { kind, text } = this.atoms[at];
    if (kind === "sign" && text !== "#") return this.make("sign", at, at + 1);
    // "10 of item # 2123" is no gauge.
    if (kind === "sign" && near(this.atoms[at + 1], SPACED) && /^\d{3,4}$/.test(this.atoms[at + 1].text) && this.exactPart(at + 1)) return this.make("sign", at, at + 1);
    return this.exactPart(at) ?? this.saidPart(at) ?? this.stuckCount(at) ?? (startsCluster(this.atoms, at) ? this.cluster(at) : null) ?? this.dashedNumber(at) ?? this.simple(at);
  }

  /** "100-4471", "24-1001-3": the item number of somebody else, and no 100 of anything. "100-150" may be how many. */
  private dashedNumber(at: number): Token | null {
    const { atoms } = this;
    const [first, dash, second] = atoms.slice(at, at + 3);
    if (!this.book || !/^\d{1,4}$/.test(first.text) || (at > 0 && first.gap === TOUCHING) || dash?.text !== "-" || !near(dash, TOUCHING) || !near(second, TOUCHING) || !/^\d{3,6}$/.test(second.text)) return null;
    let next = at + 3;
    while (atoms[next]?.text === "-" && near(atoms[next], TOUCHING) && near(atoms[next + 1], TOUCHING) && /^(?:\d{1,6}|[a-z]{1,3})$/.test(atoms[next + 1].text)) next += 2;
    const after = atoms[next];
    // "3-100A", "4-1000' rolls", "2-125 amp"
    if (near(after, TOUCHING) && !/^[,;:.()!?]$/.test(after.text)) return null;
    if (near(after, SPACED) && !near(atoms[next + 1], TOUCHING) && /^(?:a|amps?|v|volts?|w|watts?|psi|ft|feet|foot|lbs?|rolls?|reels?|spools?|k|kcmil|mcm)$/.test(after.text)) return null;
    const written = this.written(at, next);
    const [a, b] = [Number(first.text), Number(second.text)];
    const isRange = next === at + 3 && ((a < b && a % 5 === 0 && b % 5 === 0 && b <= a * 20) || (SUPPLIES.has(a) && SUPPLIES.has(b)) || (WIRE.has(a) && b % 250 === 0));
    // One figure in front, and four or more behind: "6-1042". "2-125" are two of 125 amps.
    const isShort = first.text.length === 1 ? second.text.length < 4 || b % 250 === 0 : false;
    if (isRange || isShort || PHONE.test(written)) return null;
    return this.make("code", at, next, { value: written });
  }

  /** Facts, phrases, figures and words, without looking at part numbers. */
  private simple(at: number): Token {
    const { atoms, raw } = this;
    const scanned = this.scannedCount(at);
    if (scanned) return scanned;
    // "The 3rd floor", "2nd shift": which one, and never how many.
    if (atoms[at].kind === "number" && near(atoms[at + 1], TOUCHING) && /^(?:st|nd|rd|th)$/.test(atoms[at + 1].text) && !near(atoms[at + 2], TOUCHING)) return this.make("chat", at, at + 2);
    const free = this.freeOf(at);
    if (free) return free;
    const named = namedFactAt(atoms, at) ?? stagesAt(atoms, at) ?? plugShapeAt(atoms, at);
    if (named) return this.make(named.means.length > 0 ? "fact" : "skip", at, named.next, named);
    const phrase = phraseAt(atoms, at, atoms.length);
    if (phrase && !this.runsIntoPart(at, phrase.next) && !this.countsPhrase(at, phrase.next)) return this.meaningful(at, phrase.next, phrase.means);
    const slipped = this.book && atoms[at].kind === "word" ? misspeltPhraseAt(atoms, at) : null;
    if (slipped && !this.runsIntoPart(at, slipped.next)) return this.meaningful(at, slipped.next, slipped.means, { read: slipped.read });
    const figure = figureAt(atoms, at, raw);
    if (figure && this.countsSpacedPart(at)) return this.make("number", at, at + 1, { means: [numberKey(atoms[at].text)], n: Number(atoms[at].text) });
    if (figure) return this.number(at, figure);
    return atoms[at].kind === "word" ? this.word(at) : this.make("sign", at, at + 1);
  }

  /** "Lead free", "powder-free": a property of its own, and the opposite of the word in front. */
  private freeOf(at: number): Token | null {
    const { atoms } = this;
    const { kind, text } = atoms[at];
    const next = atoms[at + 1]?.text === "-" && near(atoms[at + 1], TOUCHING) ? at + 2 : at + 1;
    if (kind !== "word" || !near(atoms[next], SPACED) || atoms[next].text !== "free" || isFiller(text) || isEveryday(text) || NO_PART_OF_GOODS.test(text)) return null;
    return this.make("word", at, next + 1, { means: [`${singular(text)} free`] });
  }

  /** "A B68" is one belt, and no Allen-Bradley. */
  private runsIntoPart(at: number, next: number): boolean {
    const after = this.atoms[next];
    return after?.kind === "number" && near(after, TOUCHING) && this.atoms[next - 1].gap === SPACED && next - 1 > at && (this.exactPart(next - 1)?.next ?? 0) > next;
  }

  /** The "1" of "1 hole saw" and "1 time clock" counts them. It makes no one-hole saw, and no one-time clock. */
  private countsPhrase(at: number, next: number): boolean {
    const { atoms } = this;
    return /^(?:\d+|one|two)$/.test(atoms[at].text) && near(atoms[at + 1], SPACED) && (phraseAt(atoms, at + 1, atoms.length)?.next ?? 0) > next;
  }

  /** The 12 of "12A48": twelve belts, sooner than 12 amps and a 48. */
  private stuckCount(at: number): Token | null {
    const { atoms } = this;
    const [count, letters] = [atoms[at], atoms[at + 1]];
    if (!/^[1-9]\d{0,2}$/.test(count.text) || (at > 0 && count.gap === TOUCHING) || letters?.kind !== "word" || !near(letters, TOUCHING)) return null;
    const part = this.exactPart(at + 1);
    if (part?.kind !== "part" || part.next < at + 3 || near(atoms[part.next], TOUCHING)) return null;
    return this.make("number", at, at + 1, { means: [numberKey(count.text)], n: Number(count.text) });
  }

  /** "lO" is 10, and an "l" alone in its column is 1. Anywhere else "I" is a person and "L" a size. */
  private scannedCount(at: number): Token | null {
    const { atoms } = this;
    const [atom, after] = [atoms[at], atoms[at + 1]];
    if (atom.kind !== "word" || !this.book || !/^[il]o{0,3}$/.test(atom.text)) return null;
    const written = this.raw.slice(atom.start, atom.end);
    const starts = at === 0 || atom.gap >= NEW_ROW;
    const ends = after === undefined || after.gap >= NEW_ROW;
    const inColumn = (starts || atom.gap >= APART) && (ends || after.gap >= APART) && !(starts && ends);
    if (!(/^[lI]O+$/.test(written) || /^[lI]$/.test(written)) || !(inColumn || /^lO+$/.test(written))) return null;
    const value = figuresFor(atom.text);
    return { ...this.number(at, { next: at + 1, value, n: Number(value), means: [numberKey(value)], labelled: false, spoken: false, loose: false }), read: value };
  }

  private meaningful(at: number, next: number, means: Meaning[], more: Partial<Token> = {}): Token {
    const kind = means.every((m) => m.startsWith("#")) ? "brand" : means.every((m) => m.startsWith("@")) ? "fact" : "word";
    return this.make(kind, at, next, { means, ...more });
  }

  private number(at: number, figure: NonNullable<ReturnType<typeof figureAt>>): Token {
    const { atoms } = this;
    const { next, value, n, spoken, loose } = figure;
    if (next === at + 1 && atoms[at].text === "one" && this.standsForIt(at)) return this.make("chat", at, next);
    if (figure.labelled) return this.make("fact", at, next, { means: figure.means, value, n, spoken, loose, ...(figure.current && { current: figure.current }) });
    const means = [...figure.means];
    // The 30 of "br30" counts nothing. The 4 of "x4" does.
    if (near(atoms[at], TOUCHING) && atoms[at - 1]?.kind === "word" && !COUNT_MARKS.has(atoms[at - 1].text)) return this.make("number", at, next, { means, value });
    const gas = this.gasByNumber(at, next, value);
    if (gas) return this.make("fact", at, next, { means: [gas], value });
    if (/^\d{2,4}$/.test(value) && this.book?.answers(shortPartKey(value))) means.push(shortPartKey(value));
    // "1 inch pvc 90": the trade calls an elbow by its bend.
    if (value === "90" || value === "45") means.push("elbow", attribute("degrees", value));

    const after = atoms[next];
    // "6 of the 30s", "sealtite 90s": a size, and never a count.
    if (near(after, TOUCHING) && after.text === "s") return this.make("number", at, next + 1, { means, value });
    const startsPart = after !== undefined && after.gap > TOUCHING && near(atoms[next + 1], TOUCHING) && atoms[next + 1].kind === "number";
    const said = !near(after, SPACED) || startsPart ? null : after.text === "'" ? "FT" : after.kind === "word" ? unitOf(after.text) : null;
    // The 77 of "yellow 77 quart" is a name. A quart that is counted has been read with its number.
    const unit = ouncesIn(said) === null ? said : null;
    // "3/4 lb" and "3 LB 3/4 threaded" are conduit bodies. "25 lb" is a weight.
    const body = unit === "LB" && (value.includes("/") || (near(atoms[next + 1], SPACED) && atoms[next + 1].text.includes("/")));
    if (!unit || Number.isNaN(n) || body) {
      const isPart = n >= PART_FROM && means.some((m) => m.startsWith("p:")) && this.isCounted(at);
      return this.make("number", at, next, { means, value, n: isPart ? NaN : n, spoken, loose });
    }
    const measured = unit === "FT" || unit === "LB";
    if (measured) means.unshift(attribute(unit === "FT" ? "lengthFt" : "weightLb", value));
    return this.make("number", at, measured ? next + 1 : next, { means, value, n, spoken, loose, unit, unitNext: next + 1 });
  }

  /** "2 A 48" at the start of a row are two A48 belts, and not 2 amps. */
  private countsSpacedPart(at: number): boolean {
    const { atoms, raw } = this;
    const [before, number, letter] = [atoms[at - 1], atoms[at], atoms[at + 1]];
    if (letter?.kind !== "word" || letter.text.length > 1 || letter.gap !== SPACED || raw[letter.start] === letter.text || !/^(?:[2-9]|1[0-2]?)$/.test(number.text)) return false;
    const opens = !before || number.gap >= NEW_ROW || /^(?:[,;&]|and)$/.test(before.text);
    return opens && atoms[at + 2]?.kind === "number" && atoms[at + 2].gap === SPACED && this.exactPart(at + 1) !== null;
  }

  /** "one 5462", "2 ea 5462": how many has been said, so the next figure is what they want. */
  private isCounted(at: number): boolean {
    const { atoms } = this;
    let j = at;
    while (at - j < 2 && near(atoms[j], SPACED) && COUNT_LINKS.has(atoms[j - 1]?.text ?? "")) j--;
    const [count, before] = [atoms[j - 1], atoms[j - 2]];
    if (!count || !near(atoms[j], SPACED)) return false;
    // The 2 of "T8 2 5462" counts. The 8 of "T8 5462" does not.
    if (count.kind === "number") return /^\d{1,3}$/.test(count.text) && !(near(count, TOUCHING) && before !== undefined && before.kind !== "sign");
    return isNumberWord(count.text);
  }

  /** "2 jugs of 22", "2 22 jugs": refrigerant goes by its number alone. */
  private gasByNumber(at: number, next: number, value: string): Meaning | null {
    const { atoms } = this;
    const jugs = (k: number) => near(atoms[k], SPACED) && /^(?:CYL|DRUM|PAIL)$/.test(unitOf(atoms[k].text) ?? "");
    const behind = atoms[at - 1]?.text === "of" ? at - 2 : at - 1;
    const told = jugs(behind) || (jugs(next) && atoms[at - 1]?.kind === "number") || this.isBesideGas(at, next, value);
    return told ? gasOf(value) : null;
  }

  /** "410a x4", and on the next row "404 x2": a number that opens its row under the name of another one. */
  private isBesideGas(at: number, next: number, value: string): boolean {
    const { atoms } = this;
    const opens = at === 0 || atoms[at].gap >= NEW_ROW;
    const counted = /^(?:[x:-]|qty)$/.test(atoms[next]?.text ?? "") || atoms[next]?.kind === "number";
    if (!opens || !counted || gasOf(value) === null) return false;
    const from = Math.max(0, at - NEARBY);
    return atoms.slice(from, next + NEARBY).some((atom, k) => {
      if (/^(?:freon|refrigerants?|refrigerante)$/.test(atom.text)) return true;
      const letter = atoms[from + k + 1];
      return from + k !== at && atom.kind === "number" && atom.text.length === 3 && near(letter, TOUCHING) && /^[a-c]$/.test(letter.text) && gasOf(atom.text) !== null;
    });
  }

  /** "the stem mount one", "the big one for the lobby". */
  private standsForIt(at: number): boolean {
    const [before, , after] = [this.atoms[at - 1], this.atoms[at], this.atoms[at + 1]];
    if (before?.kind !== "word" || this.atoms[at].gap > SPACED || COUNTING.has(before.text)) return false;
    return !near(after, SPACED) || after.kind === "sign" || AFTER_ONE.has(after.text);
  }

  /** "Can we pay", "if you can": no can of anything. */
  private isAsking(at: number): boolean {
    const [before, after] = [this.atoms[at - 1]?.text ?? "", this.atoms[at + 1]?.text ?? ""];
    return this.atoms[at].text === "can" && (PRONOUNS.has(before) || PRONOUNS.has(after));
  }

  /** The capital in "3/4 L" and "1/2 M copper" is the type of the pipe. */
  private isPipeType(at: number): boolean {
    const { atoms, raw } = this;
    const [before, atom, after] = [atoms[at - 1], atoms[at], atoms[at + 1]];
    if (!/^[klm]$/.test(atom.text) || atom.gap !== SPACED || raw[atom.start] === atom.text || !/^\d-?\d?\/?\d?$/.test(before?.text ?? "")) return false;
    return !near(after, SPACED) || COPPER_BEHIND.test(after.text);
  }

  /** The cans of "2 8oz cans" are no lights. */
  private isFilled(at: number): boolean {
    const [number, label] = [this.atoms[at - 2], this.atoms[at - 1]];
    return number?.kind === "number" && near(this.atoms[at], SPACED) && near(label, SPACED) && (/^(?:oz|ounces?|ml)$/.test(label.text) || ouncesIn(unitOf(label.text)) !== null);
  }

  /** "My sign supply house has them" is about a shop. */
  private isShop(at: number): boolean {
    const [supply, house] = [this.atoms[at + 1], this.atoms[at + 2]];
    return near(supply, SPACED) && supply.text === "supply" && near(house, SPACED) && /^(?:house|store|shop|company|co|guys?)$/.test(house.text);
  }

  private word(at: number): Token {
    const { text } = this.atoms[at];
    if (this.isAsking(at)) return this.make("chat", at, at + 1);
    if (this.isShop(at)) return this.make("chat", at, at + 1, { means: meaningsOf(text) ?? [] });
    if (this.isFilled(at) && unitOf(text)) return this.make("unit", at, at + 1, { unit: unitOf(text) });
    if (this.book && this.isPipeType(at)) return this.make("fact", at, at + 1, { means: [attribute("family", text.toUpperCase())] });
    const unit = unitOf(text);
    const means = meaningsOf(text);
    if (means) return this.meaningful(at, at + 1, means, { unit });
    const one = singular(text);
    if (!this.book) return this.make("word", at, at + 1, { means: [one], unit });
    if (unit) {
      const ounces = ouncesIn(unit);
      return this.make("unit", at, at + 1, { unit, means: [...(ounces ? [attribute("holds", String(ounces))] : []), ...(this.book.answers(one) ? [one] : [])] });
    }
    const family = attribute("family", text.toUpperCase());
    if (text.length > 1 && this.book.answers(family)) return this.make("fact", at, at + 1, { means: [family, one] });
    const answered = text.length > 1 && this.book.answers(one);
    if (text.length === 1 && this.book.answers(family)) return this.make("chat", at, at + 1, { means: [family] });
    if (isFiller(text) || isEveryday(text) || text.length === 1) {
      return this.make("chat", at, at + 1, { means: answered ? [one] : [] });
    }
    if (answered) return this.make("word", at, at + 1, { means: [one] });
    if (this.book.answers(shortPartKey(text))) return this.make("word", at, at + 1, { means: [shortPartKey(text)] });
    const corrected = this.book.correct(text);
    if (corrected) {
      return this.meaningful(at, at + 1, meaningsOf(corrected) ?? [corrected], { read: corrected, unit: unitOf(corrected) });
    }
    return this.make("unknown", at, at + 1);
  }

  /** The longest part number that starts here, over dashes and single spaces. */
  private exactPart(at: number): Token | null {
    const { atoms, book } = this;
    if (!book) return null;
    let key = "";
    let spaced = false;
    let best: { key: string; next: number } | null = null;
    for (let j = at; j < atoms.length && j < at + 30; j++) {
      const atom = atoms[j];
      if (j > at && atom.gap > SPACED) break;
      if (atom.kind === "sign") {
        if (j === at || !PART_SIGNS.has(atom.text)) break;
        continue;
      }
      if (j > at && atom.gap === SPACED) {
        spaced = true;
        if (atom.kind === "number" && atoms[j - 1].kind === "number" && key.length < 6) break;
        // The article in "a 42 inch" is not the A of an A42 belt.
        if (j === at + 1 && atoms[at].text === "a" && this.raw[atoms[at].start] === "a") break;
        // "4 L5-30 plugs" are four plugs, not a 4L530 belt.
        if (j === at + 1 && atoms[at].kind === "number" && plugShapeAt(atoms, j)) break;
      }
      key += j === at ? (SPELLED_OUT[atom.text] ?? bare(atom.text)) : bare(atom.text);
      if (!book.parts.begins(key)) break;
      if (book.parts.has(key) && this.endsPart(j + 1, spaced) && !this.measures(at, j)) best = { key, next: j + 1 };
    }
    if (!best || (isWeakKey(best.key) && !this.isOrdered(at, best))) return null;
    const { next } = best;
    if (next === at + 1 && atoms[at].kind === "word" && (meaningsOf(atoms[at].text) || isEveryday(atoms[at].text))) return null;
    const plural = near(atoms[next], TOUCHING) && atoms[next].text === "s" ? next + 1 : next;
    const hits = book.parts.find(best.key)!;
    // Three figures may be ours by chance.
    return this.make("part", at, plural, { value: this.written(at, next), hits: best.key.length < 4 && isWeakKey(best.key) ? hits.map((hit) => ({ ...hit, sure: Math.min(hit.sure, BY_CHANCE) })) : hits });
  }

  /** "1-1/2 emt 100 ft" is a hundred feet of conduit, and no EMT-100. */
  private measures(at: number, last: number): boolean {
    const [word, number, unit] = [this.atoms[at], this.atoms[last], this.atoms[last + 1]];
    return last === at + 1 && word.kind === "word" && number.kind === "number" && number.gap === SPACED && near(unit, SPACED) && /^(?:ft|feet|foot|'|lbs?|pounds?|in|inch|inches|")$/.test(unit.text);
  }

  /** Two or three rows may be about "2123" and nothing else in a column for part numbers. */
  asPart(at: number) {
    const hits = /^\d{3,4}$/.test(this.atoms[at].text) && !this.named.has(at) && this.book?.parts.find(this.atoms[at].text);
    if (!hits) return;
    this.named.set(at, hits);
    this.read.delete(at);
  }

  /**
   * "10 2123", "2123 x 10", "192 - 25 ea": three or four figures that are a number
   * of ours, beside the count of them. Anywhere else they are a count themselves,
   * a year or a room.
   */
  private isOrdered(at: number, { key, next }: { key: string; next: number }): boolean {
    if (!/^\d{3,4}$/.test(key) || next !== at + 1) return false;
    if (key.length === 4 && this.isCounted(at)) return true;
    const { atoms, book } = this;
    const isOurs = (text: string) => text.length >= key.length && book!.parts.has(text);
    const isCount = (i: number) => atoms[i]?.kind === "number" && /^[1-9]\d{0,3}$/.test(atoms[i].text) && !isOurs(atoms[i].text);
    const isPiece = (i: number) => { const unit = unitOf(atoms[i]?.text ?? ""); return unit !== null && !isMeasure(unit); };
    const opens = (i: number) => i <= 0 || atoms[i].gap >= NEW_ROW || PARTS_ROWS.test(atoms[i - 1].text);
    const ends = (i: number) => !atoms[i] || atoms[i].gap >= NEW_ROW || PARTS_ROWS.test(atoms[i].text) || /^(?:[.!?]|please|pls|thanks|thx)$/.test(atoms[i].text);
    const isAlone = (i: number) => (i === 0 || atoms[i].gap >= NEW_ROW) && (!atoms[i + 1] || atoms[i + 1].gap >= NEW_ROW);
    // "1. 2123 x 10", "item # 2123 - 10"
    let from = at;
    while (from > 0 && at - from < 6 && atoms[from].gap < NEW_ROW && NAMES_NUMBER.test(atoms[from - 1].text)) from--;
    if (from > 0 && atoms[from].gap < NEW_ROW && /^[.)]$/.test(atoms[from].text) && atoms[from - 1].kind === "number") from--;
    if (opens(from)) {
      let i = next;
      while (i < next + 4 && atoms[i] && atoms[i].gap < NEW_ROW && /^(?:[-x*:=(,#|]|qty|quantity|need|want|times)$/.test(atoms[i].text)) i++;
      // One cell of a table on each row: "2123", "10", "2124", "4".
      if (i === next && isAlone(from) && atoms[i]?.gap === NEW_ROW && isCount(i) && isAlone(i) && !(atoms[i].text.length > 2 && book!.parts.has(atoms[i].text))) return true;
      if (isCount(i) && atoms[i].gap < NEW_ROW) {
        i++;
        while (i < next + 7 && atoms[i] && atoms[i].gap < NEW_ROW && (/^[).]$/.test(atoms[i].text) || isPiece(i))) i++;
        if (ends(i)) return true;
      }
    }
    // "10 ea 192", "qty 10 of part no. 192", and "10 192" on a row of its own.
    let i = at - 1;
    while (i > 0 && at - i < 7 && atoms[i + 1].gap < NEW_ROW && (/^(?:[-x*#).:]|of|your|the|those|these)$/.test(atoms[i].text) || NAMES_NUMBER.test(atoms[i].text) || isPiece(i))) i--;
    if (i === at - 1 && atoms[at].gap === NEW_ROW && isCount(i) && isAlone(i) && isAlone(at) && !(atoms[i].text.length > 2 && book!.parts.has(atoms[i].text))) return true;
    if (i < 0 || atoms[i + 1].gap >= NEW_ROW || !isCount(i) || (near(atoms[i], TOUCHING) && atoms[i - 1] !== undefined && atoms[i - 1].text !== "(")) return false;
    const [behind, after] = [atoms[next], atoms[next + 1]];
    // "10 x 125 amp", "4 x 125 x 2"
    if (behind && behind.gap < NEW_ROW && (behind.kind === "number" || (behind.gap === TOUCHING && !/^[,;.!?)]$/.test(behind.text)) || /^[x*"'/-]$/.test(behind.text) || unitOf(behind.text) !== null || /^(?:a|amps?|v|volts?|w|watts?|deg|degrees?)$/.test(behind.text) || (behind.kind === "sign" && after?.kind === "number" && near(after, TOUCHING)))) return false;
    return i < at - 1 || opens(i) || NAMES_NUMBER.test(atoms[i - 1].text);
  }

  /** "Queue oh one twenties", "H O M two thirty": letters by name and a number in words. */
  private saidPart(at: number): Token | null {
    const { atoms, book } = this;
    let letters = "";
    let next = at;
    for (; letters.length < SPELLED && atoms[next]?.kind === "word" && (next === at || atoms[next].gap === SPACED); next++) {
      const { text } = atoms[next];
      const letter = text.length === 1 ? text.toUpperCase() : LETTER_NAMES[text];
      if (!letter) break;
      letters += letter;
    }
    if (!book || letters.length < 2 || !isNumberWord(atoms[next]?.text ?? "") || atoms[next].gap > SPACED) return null;
    const number = saidNumber(atoms, next);
    const hits = number && book.parts.find(letters + number.value);
    return hits ? this.make("part", at, number.next, { value: this.written(at, number.next), hits }) : null;
  }

  /** Whether a part number may stop before an atom. */
  private endsPart(at: number, spaced: boolean): boolean {
    const { atoms } = this;
    const atom = atoms[at];
    if (!atom) return true;
    // "H 1-1/8" is no H 1.
    if (atoms[at - 1].kind === "number" && runsIntoFraction(atoms, at - 1)) return false;
    if (atom.gap > TOUCHING) {
      // "QO 120 volt": the figure belongs to what follows it.
      const figure = spaced && atoms[at - 1].kind === "number" ? figureAt(atoms, at - 1, this.raw) : null;
      return !figure?.labelled;
    }
    const after = atoms[at + 1];
    if (atom.kind === "word") {
      return atom.text === "s" || (atom.text === "x" && after?.kind === "number") || unitOf(atom.text) === "EA";
    }
    if (atom.kind === "number" || !near(after, TOUCHING) || !PART_SIGNS.has(atom.text)) return atom.kind === "sign";
    // "QO120/QO230" are two. "QO120-12" may be twelve of them. "QO120-CP" and "QO120-1/8" are something else.
    return atom.text === "/" || atom.text === "." || (after.kind === "number" && after.text.length < 5 && !isProperFraction(after.text) && !near(atoms[at + 2], TOUCHING));
  }

  private written(at: number, next: number): string {
    return this.raw.slice(this.atoms[at].start, this.atoms[next - 1].end);
  }

  /** Letters and figures run together: a known code, a measured number, a damaged part number. */
  private cluster(at: number): Token | null {
    const { atoms, book } = this;
    const end = clusterEnd(atoms, at);
    if (!book || end === at + 1) return null;
    const written = this.written(at, end);
    const key = bare(written);
    if (!/\d/.test(key) || !/[A-Z]/.test(key)) return null;
    // "1451-W2" reads as figures too, and is a number with two of its signs the wrong way round.
    if (this.readsCleanly(at, end)) return /\d-[a-z]\d/i.test(written) ? this.damagedPart(at, end) : null;
    const code = codeKey(written);
    if (book.answers(code)) return this.make("code", at, end, { value: written, means: [code] });
    // "Swap the T4s for T6s"
    const single = atoms[end - 1].text === "s" ? this.written(at, end - 1) : null;
    if (single && book.answers(codeKey(single))) return this.make("code", at, end, { value: single, means: [codeKey(single)] });
    // "2 B53s" are belts we do not carry, and "53S" may be the end of a number.
    const isPlural = single !== null && atoms[end - 2].kind === "number" && written.endsWith("s");
    return this.restoredFigure(at, end) ?? this.damagedPart(at, end) ?? this.make("code", at, end, { value: isPlural ? single : written });
  }

  /** Whether everything in a cluster is a figure or a word we know, so that it is no code. */
  readsCleanly(at: number, end: number): boolean {
    const { atoms } = this;
    for (let i = at; i < end; ) {
      const token = this.simple(i);
      const { kind, text } = atoms[i];
      if (token.kind === "unknown" || token.read) return false;
      if (!this.book && token.kind === "word" && token.next === i + 1 && !meaningsOf(text)) return false;
      // A letter that runs into a figure makes a code: A42, T6. "x4" is four of them.
      if (kind === "word" && text.length === 1 && token.next === i + 1) {
        if (!TAILS.has(text) || (i === at && text !== "x")) return false;
      }
      i = token.next;
    }
    return true;
  }

  /** "2OA" is 20 A and "l5" is 15. */
  private restoredFigure(at: number, end: number): Token | null {
    const { atoms, text } = this;
    const from = atoms[at].start;
    const to = atoms[end - 1].end;
    // "S0" may be 50. "B52" is a belt, "B53s" are several, and neither is 852 of anything.
    if (/^[bsz]\d*[1-9]\d*s?$/.test(text.slice(from, to))) return null;
    // "60B18" is a sprocket and "L099" a coupling. A scanner takes a 1 for a small l, and an 8 for a B in "4B0 volts".
    if (/^\d{2,}[bszg]\d{2,}s?$/.test(text.slice(from, to)) || /^L\d{3}(?!\d)/.test(this.raw.slice(from, to))) return null;
    const restored = figuresRestored(text.slice(from, to));
    if (restored === text.slice(from, to)) return null;
    // Enough of what follows to see a unit: "2O amp".
    const tail = text.slice(to, to + 12);
    const mini = atomize(restored + tail);
    const figure = figureAt(mini, 0, restored + tail);
    if (!figure || mini[figure.next - 1].end < restored.length) return null;
    if (!figure.labelled && !/^[\d/.-]+$/.test(restored)) return null;
    let next = end;
    while (atoms[next] && atoms[next].end - from <= mini[figure.next - 1].end) next++;
    return { ...this.number(at, { ...figure, next }), read: restored.toUpperCase(), wrote: this.written(at, end) };
  }

  private damagedPart(at: number, end: number): Token | null {
    const { atoms, book } = this;
    // "Q0120x12", "Q0120-12": try the whole first, then without a quantity glued to its end.
    for (const stop of [end, end - 2]) {
      // Nobody orders an eighth of one: the -1/8 is part of what they want.
      if (stop <= at || (stop < end && !(atoms[end - 1].kind === "number" && /^[x-]$/.test(atoms[stop].text) && !isProperFraction(atoms[end - 1].text)))) continue;
      const written = this.written(at, stop);
      const hits = book!.parts.repair(written);
      if (hits.length > 0) return this.make("part", at, stop, { value: written, hits });
    }
    return null;
  }
}
