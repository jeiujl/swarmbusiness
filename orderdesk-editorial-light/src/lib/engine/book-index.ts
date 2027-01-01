import { coolantValues, voltValues, type Current } from "@/lib/engine/figures";
import { LOOSE_NOUNS, NAMED_BY } from "@/lib/engine/lexicon";
import { asFraction, pairKind } from "@/lib/engine/numbers";
import { OwnWords } from "@/lib/engine/own-words";
import { isWeakKey, PartNumbers } from "@/lib/engine/part-numbers";
import { Speller } from "@/lib/engine/speller";
import { atomize, bare, plain, writtenAs, type Atom } from "@/lib/engine/text";
import { clusterEnd, codeKey, Reader, shortPartKey, type Knowledge, type Token } from "@/lib/engine/tokens";
import {
  attribute,
  isDescribing,
  isEveryday,
  isFiller,
  isKindWord,
  isTrade,
  meaningsOf,
  numberKey,
  singular,
  SPECIAL,
  tradeVocabulary,
  type Meaning,
} from "@/lib/engine/words";
import type { Attrs, Book, Sku } from "@/lib/types";

/**
 * The catalog, read once by the same rules as a request, so that both sides of
 * a match speak the same language. Built on first use and kept for as long as
 * the book itself.
 */

/** How plainly an item states something: in its attributes, its description, or only in what people call it. */
export const STATED = 3;
export const DESCRIBED = 2;
export const CALLED = 1;

/** Letters that stand on their own in a part number are what a line of goods goes by: "EXRG EL M6". */
const LINE_OF_GOODS = /(?<![a-z\d])[a-z]{3,}(?![a-z\d])/g;

export interface Alias {
  text: string;
  /** What each word of it stands for. */
  tokens: Meaning[][];
  /** The words themselves, spaced and in lower case. */
  literal: string;
}

export interface Item {
  sku: Sku;
  /** What it says it is not: the "programmable" of "non-programmable". */
  lacking: Set<string>;
  /** Everything it answers to, and how plainly it says so. */
  keys: Map<Meaning, number>;
  /** Attributes with every value that is right for it. Anything else contradicts it. */
  facts: Map<string, Set<string>>;
  /** Which kind of volts it is for, as far as the description says. */
  current: Set<Current>;
  /** What it is: the nouns of its kind. */
  nouns: Set<Meaning>;
  /** The words of its kind one by one: "set screw" and "connector". */
  kind: { text: string; means: Meaning[] }[];
  /** Its nouns, the ones people swap for them, and what its slang calls it. */
  names: Set<Meaning>;
  /** Those of them that take in more than it, or belong to its neighbour: "fitting" for a coupling. */
  near: Set<Meaning>;
  /** The last word of each name it goes by, known to us or not: the "block" of a pillow block. */
  lastNames: Set<string>;
  /** Words that name it without the noun: "3/4 EMT" is conduit, "45/5" is a capacitor. */
  namedBy: Meaning[];
  /** What the description says beyond the noun: "insulated", "steel". */
  features: Meaning[];
  /** The features a buyer who wants them would mention: "gfci", "compression". */
  special: Meaning[];
  /** What only comes with it: the charger of a receptacle "W/USB CHARGER". */
  extras: Set<Meaning>;
  aliases: Alias[];
  /** "12/2", "45/5": printed on it, so that it is none of the others. */
  pairs: string[];
  /** 0 to 1: how much of it we keep, which says how often it is asked for. */
  usual: number;
}

export interface CatalogIndex extends Knowledge {
  items: Item[];
  /** Items by what they answer to. */
  postings: Map<Meaning, number[]>;
  /** Every noun some item goes by. */
  nouns: Set<Meaning>;
  /** What the things of one maker are called, by brand. */
  madeBy: Map<Meaning, Set<Meaning>>;
  /** What some items say they are not. */
  lacking: Set<string>;
  /** What some items are sold for not needing: the "rinse" of "no rinse". */
  withNo: Set<string>;
  /** What we call each item, for the papers of ours that come back. */
  ownWords: OwnWords;
}

const loose = new Map<string, { same: string[]; near: string[] }>(
  LOOSE_NOUNS.trim().split("\n").map((row) => {
    const [noun, others] = row.split(": ");
    const words = others.split(" ");
    return [noun, { same: words.filter((word) => !word.startsWith("~")), near: words.flatMap((word) => (word.startsWith("~") ? [word.slice(1)] : [])) }];
  }),
);

/** For each noun, what names it by itself. */
const namedBy = new Map<string, Meaning[]>(
  NAMED_BY.trim().split("\n").map((row) => {
    const [noun, means] = row.split(": ");
    return [noun, means.split(" ")];
  }),
);

/** Values an attribute answers to, the printed one first. */
function valuesOf(key: string, value: string | number): string[] {
  const text = String(value);
  switch (key) {
    case "volts":
    case "coil":
      return voltValues(text);
    case "refrigerant":
      return coolantValues(text);
    case "dims": {
      const [a, b, ...rest] = text.split("x");
      return [text, [b, a, ...rest].join("x")];
    }
    case "mfd":
      return [...new Set([text, text.replace("-", "/")])];
    case "family":
      // RK1 and RK5 fuses are both class R and fit the same holder.
      return /^RK\d$/.test(text) ? [text, "R"] : [text];
    default:
      return [text];
  }
}

/** "3500/4000/5000K" lists three temperatures. Written out, each is read on its own. */
const spelledOut = (description: string): string =>
  description
    .replace(/\d+(?:\/\d+)+(?=(?:K|LM|W)\b)|\d+(?:\/\d+){2,}(?=V\b)/g, (list) => list.replace(/\//g, "\u0000"))
    .replace(/\d+(?:\u0000\d+)+(K|LM|W|V)/g, (list, unit) => list.slice(0, -unit.length).split("\u0000").map((n: string) => n + unit).join(" "));

/** Words with one space between them, so that slang can be recognised as written. */
export const literalOf = (atoms: Atom[]): string =>
  atoms.filter((atom) => atom.kind !== "sign" || atom.text === "#").map((atom) => singular(atom.text)).join(" ")
    // "1-1/2 emt" does not say "1/2 emt".
    .replace(/\b(\d+) (\d+\/\d+)\b/g, "$1-$2");

/** A word that says something about an item, as against an attribute, a brand, a number or padding. */
const isTelling = (key: Meaning) => key.length > 1 && !/^(?:@|#|n:|c:|p:)/.test(key) && (isTrade(key) || (!isFiller(key) && !isEveryday(key)));

/** Plain words for goods that have a closer name on file. */
const OPENS = new Set<Meaning>(["cable", "wire", "cord", "pipe", "conduit"]);

/** Behind it a description lists what comes with the goods. */
const COMES_WITH = /\bW\//;

/** "NO RINSE", and neither "NO 5" nor "1NO". */
const WITH_NO = /\bno[- ]([a-z]{3,20})\b/gi;

const BENT = /\b(?:elbows?|ells?|90|45)\b/i;

class ItemReader {
  private readonly keys = new Map<Meaning, number>();
  private readonly facts = new Map<string, Set<string>>();
  private readonly current = new Set<Current>();

  constructor(private readonly sku: Sku) {}

  private answer(key: Meaning, how: number) {
    if ((this.keys.get(key) ?? 0) < how) this.keys.set(key, how);
  }

  private fact(key: string, value: string) {
    const values = this.facts.get(key);
    if (values) values.add(value);
    else this.facts.set(key, new Set([value]));
  }

  private attributes(attrs: Attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null) continue;
      for (const v of valuesOf(key, value)) {
        this.answer(attribute(key, v), STATED);
        this.fact(key, v);
        if (/^\d/.test(v)) this.answer(numberKey(v), STATED);
        const fraction = asFraction(v);
        if (fraction) this.answer(numberKey(fraction), STATED);
      }
      if (key === "family" || key === "code") this.answer(String(value).toLowerCase(), STATED);
      if (key === "code") this.answer(codeKey(String(value)), STATED);
      // Each side of a dimension is also a size somebody may name on its own.
      for (const side of key === "dims" ? String(value).split("x") : []) {
        this.answer(numberKey(side), STATED);
        this.fact("size", side);
      }
    }
  }

  /** The "DP" of a one pole contactor is "definite purpose" and not "double pole". */
  private isRuledOut(key: Meaning, stated: ReadonlySet<string>): boolean {
    const name = key.startsWith("@") ? key.slice(1, key.indexOf("=")) : "";
    return stated.has(name) && !this.facts.get(name)?.has(key.slice(key.indexOf("=") + 1));
  }

  /** "90" is an elbow to the trade. The 45 of a 45 MFD capacitor is none. */
  private withoutBend(token: Token): Token {
    const { kind, description } = this.sku;
    if (token.kind !== "number" || !token.means.includes("elbow") || BENT.test(kind) || BENT.test(description.replaceAll(/\b(?:90|45)\b(?! ?DEG)/g, ""))) return token;
    return { ...token, means: token.means.filter((key) => key !== "elbow" && !key.startsWith("@degrees=")) };
  }

  /** What a stretch of catalog text says. Attributes on file outrank what the description repeats. */
  private describe(text: string, how: number, stated: ReadonlySet<string>): Token[] {
    const reader = new Reader(text, null);
    const { atoms } = reader;
    for (let at = 0, end = 0; at < atoms.length; at = end) {
      end = clusterEnd(atoms, at);
      if (end === at + 1) continue;
      const code = bare(text.slice(atoms[at].start, atoms[end - 1].end));
      if (/[A-Z]/.test(code) && /\d/.test(code) && code.length < 24 && !reader.readsCleanly(at, end)) this.answer(codeKey(code), how);
    }
    const tokens = reader.tokens(0, atoms.length).map((token) => this.withoutBend(token));
    for (const token of tokens) {
      if (token.kind === "word" && !token.means.some((key) => isTelling(key) || isKindWord(key))) continue;
      if (token.current && how >= DESCRIBED) this.current.add(token.current);
      // The 240 of "240/480V PRI 120V SEC" does not come out of it.
      for (const key of token.means) if ((token.kind !== "word" && !key.startsWith("@coil=")) || !this.isRuledOut(key, stated)) this.answer(key, how);
      // A word with two meanings states neither for sure.
      const sure = new Set(token.means.filter((m) => m.startsWith("@")).map((m) => m.slice(1, m.indexOf("="))));
      if (token.kind !== "fact" || how < DESCRIBED || (sure.size > 1 && !sure.has("volts"))) continue;
      for (const key of token.means) {
        const eq = key.indexOf("=");
        const name = key.slice(1, eq);
        if (!key.startsWith("@") || name === "coil" || stated.has(name)) continue;
        // "24VAC COIL" is no line voltage.
        if (name === "volts" && stated.has("coil")) continue;
        this.fact(name, key.slice(eq + 1));
      }
    }
    return tokens;
  }

  read(): Item {
    const { sku } = this;
    this.attributes(sku.attrs);
    const stated = new Set(this.facts.keys());
    const described = this.describe(spelledOut(sku.description), DESCRIBED, stated);
    const kind = this.describe(sku.kind, DESCRIBED, stated);
    const kindAtoms = atomize(plain(sku.kind));
    const [front, ...behind] = sku.description.split(COMES_WITH);
    const itself = new Set([...this.describe(front, CALLED, stated), ...kind].flatMap((t) => t.means));
    const extras = this.describe(behind.join(" "), CALLED, stated).flatMap((t) => t.means).filter((key) => !itself.has(key));
    this.describe(sku.brand, DESCRIBED, stated);
    for (const { brand } of sku.replaces) this.describe(brand, CALLED, stated);
    for (const mpn of [sku.mpn, ...sku.replaces.map((r) => r.mpn)]) {
      const key = bare(mpn);
      if (/^\d+$/.test(key) && isWeakKey(key)) this.answer(shortPartKey(key), STATED);
      for (const run of mpn.match(/\d{3,}/g) ?? []) this.answer(numberKey(run), CALLED);
    }
    for (const [name] of sku.mpn.toLowerCase().matchAll(LINE_OF_GOODS)) if (!meaningsOf(name) && !isEveryday(name) && !isFiller(name)) this.answer(shortPartKey(name), STATED);

    const aliases = sku.aliases.map((text) => ({
      text,
      tokens: this.describe(text, CALLED, stated)
        .filter((token) => token.means.length > 0 && token.kind !== "sign")
        .map((token) => token.means),
      literal: literalOf(atomize(plain(text))),
    }));

    // "120/240" is what most people write for a transformer that takes 208 as well.
    const [low, mid, high] = String(sku.attrs.volts ?? "").split("/");
    if (high) for (const pair of [`${low}/${high}`, `${low}/${mid}`, `${mid}/${high}`]) {
      this.answer(numberKey(pair), STATED);
      this.answer(attribute("volts", pair), STATED);
      this.fact("volts", pair);
    }

    const nouns = new Set((kind.filter((t) => t.means.some(isTelling)).at(-1)?.means ?? []).filter(isTelling));
    const own = new Set(nouns);
    for (const noun of nouns) for (const other of loose.get(noun)?.same ?? []) own.add(other);
    // "CABLE SER 4/0" and "WIRE THHN": the word our description opens with says what it is, too.
    const [opening] = described;
    if (opening?.kind === "word" && /(?:cable|wire|cord|pipe|conduit)$/.test(sku.kind)) for (const key of opening.means) if (OPENS.has(key)) own.add(key);
    // Romex is wire to most people, and THHN is no cable to anybody.
    if (/(?:cable|wire)$/.test(sku.kind)) own.add("wire");
    const near = [...nouns].flatMap((noun) => loose.get(noun)?.near ?? []).filter((name) => !own.has(name));
    const names = new Set([...own, ...near]);
    for (const { tokens } of aliases) {
      const name = tokens.flat().filter((key) => isTelling(key) && !isDescribing(key)).at(-1);
      if (name) names.add(name);
    }
    for (const name of names) this.answer(name, CALLED);
    const words = [...described, ...kind].filter((t) => t.kind === "word").flatMap((t) => t.means);
    const features = [...new Set(words)].filter((key) => isTelling(key) && !nouns.has(key));
    const onHand = Object.values(sku.stock).reduce((sum, n) => sum + n, 0);
    return {
      sku,
      lacking: new Set([...sku.description.matchAll(/\bNON[- ]?([A-Z]{3,20})\b/g)].map(([, word]) => word.toLowerCase())),
      keys: this.keys,
      facts: this.facts,
      current: this.current,
      nouns,
      kind: kind.filter(({ kind: is, means }) => is === "fact" || means.some(isTelling)).map(({ at, next, means }) => ({ text: writtenAs(kindAtoms.slice(at, next)), means })),
      names,
      near: new Set(near),
      lastNames: new Set([literalOf(kindAtoms), ...aliases.map(({ literal }) => literal)].map((name) => name.slice(name.lastIndexOf(" ") + 1))),
      namedBy: [...nouns].flatMap((noun) => namedBy.get(noun) ?? []),
      features: features.filter((key) => !SPECIAL.has(key)),
      // Iron makes a pipe fitting a special one. Conduit bodies are as often iron as PVC.
      special: [...features, ...nouns].filter((key) => SPECIAL.has(key) && !(key === "iron" && nouns.has("conduitbody"))),
      extras: new Set(extras),
      aliases,
      pairs: [...this.keys].flatMap(([key, how]) => (how > CALLED && key.startsWith("n:") && pairKind(key.slice(2)) ? [key.slice(2)] : [])),
      usual: Math.min(1, Math.log(1 + Math.max(0, onHand)) / Math.log(500)),
    };
  }
}

function build(skus: Sku[]): CatalogIndex {
  const items = skus.map((sku) => new ItemReader(sku).read());
  const postings = new Map<Meaning, number[]>();
  const nouns = new Set<Meaning>();
  const madeBy = new Map<Meaning, Set<Meaning>>();
  items.forEach((item, i) => {
    for (const key of item.keys.keys()) {
      const posted = postings.get(key);
      if (posted) posted.push(i);
      else postings.set(key, [i]);
      if (key.startsWith("#")) madeBy.set(key, new Set([...(madeBy.get(key) ?? []), ...item.names]));
    }
    for (const noun of item.nouns) nouns.add(noun);
  });
  const words = [...postings.keys()].filter((key) => /^[a-z]{4,}$/.test(key));
  const speller = new Speller(new Set([...tradeVocabulary(), ...words]));
  const parts = new PartNumbers(skus);
  return {
    items,
    postings,
    nouns,
    madeBy,
    lacking: new Set(items.flatMap((item) => [...item.lacking])),
    withNo: new Set(skus.flatMap(({ description, aliases }) => [description, ...aliases].flatMap((text) => [...text.matchAll(WITH_NO)].map(([, word]) => word.toLowerCase())))),
    parts,
    ownWords: new OwnWords(skus, parts),
    answers: (meaning) => postings.has(meaning),
    correct: (word) => speller.correct(word),
  };
}

const built = new WeakMap<Sku[], CatalogIndex>();

/** The index for a book, built the first time it is asked for. */
export function indexCatalog(book: Book): CatalogIndex {
  const known = built.get(book.skus);
  if (known) return known;
  const index = build(book.skus);
  built.set(book.skus, index);
  return index;
}
