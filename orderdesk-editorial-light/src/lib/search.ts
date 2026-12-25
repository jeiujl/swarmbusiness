import { CATEGORY_BY_ID } from "@/data/categories";
import type { BookIndex } from "@/lib/book";
import { networkStock } from "@/lib/stock";
import type { Customer, Sku } from "@/lib/types";

/**
 * Finds items the way a counter person asks for them: a part number with or
 * without its dashes, another maker's number, slang, or a few words and sizes in
 * any order. Shared by the palette, the catalog, the line editor and the API.
 *
 * This is lookup, not reading. Working out what a contractor meant is the
 * engine's job.
 */

export interface ItemHit {
  sku: Sku;
  /** What was found, when it is not plain from the item itself: "Littelfuse FLNR030", "1900 box". */
  via: string | null;
}

interface Entry {
  sku: Sku;
  stock: number;
  /** Our own numbers, as part-number keys. */
  own: string[];
  /** Other makers' numbers this item replaces. */
  others: { key: string; shown: string }[];
  slang: { text: string; shown: string }[];
  words: string[];
}

const squashed = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "FRN-R-030" and "frn r 30" are the same number. */
const numberKey = (text: string): string =>
  squashed(text).replace(/(^|[a-z])0+(?=\d)/g, "$1");

/** "Q0120" and "QO120" are the same number to anyone reading a fax. */
const lookalikeKey = (text: string): string =>
  squashed(text).replace(/[oilsbz]/g, (c) => ({ o: "0", i: "1", l: "1", s: "5", b: "8", z: "2" })[c]!);

const SPOKEN: [RegExp, string][] = [
  [/½/g, "1/2"],
  [/¼/g, "1/4"],
  [/¾/g, "3/4"],
  [/[×✕]/g, "x"],
  [/["”″']/g, " "],
  [/\b(single|one)[ -]pole\b/g, "1p"],
  [/\b(double|two)[ -]pole\b/g, "2p"],
  [/\b(three|triple)[ -]pole\b/g, "3p"],
  [/(\d) ?(?:amps?|a)\b/g, "$1a"],
  [/(\d) ?(?:volts?|v)\b/g, "$1v"],
  [/(\d) ?(?:poles?|p)\b/g, "$1p"],
  [/(\d) ?(?:mfd|uf|µf)\b/g, "$1mfd"],
  [/(\d) ?(?:feet|foot|ft)\b/g, "$1ft"],
  [/(\d) ?hp\b/g, "$1hp"],
  [/#(?=\d)/g, ""],
];

const plain = (text: string): string =>
  SPOKEN.reduce((said, [from, to]) => said.replace(from, to), text.toLowerCase())
    .replace(/[\s,;()]+/g, " ")
    .trim();

const wordsOf = (text: string): string[] => plain(text).split(" ").filter(Boolean);

const singular = (word: string): string =>
  word.length < 4 ? word : word.replace(/(x|ch|sh|ss)es$/, "$1").replace(/([a-rt-z])s$/, "$1");

function entryFor(sku: Sku): Entry {
  return {
    sku,
    stock: networkStock(sku),
    own: [numberKey(sku.mpn), numberKey(sku.id)],
    others: sku.replaces.map(({ brand, mpn }) => ({ key: numberKey(mpn), shown: `${brand} ${mpn}` })),
    slang: sku.aliases.map((alias) => ({ text: plain(alias), shown: alias })),
    words: [
      ...new Set(
        wordsOf(
          [sku.description, sku.brand, sku.kind, CATEGORY_BY_ID[sku.category].label, sku.mpn].join(" "),
        ),
      ),
    ],
  };
}

const entriesByBook = new WeakMap<BookIndex, Entry[]>();

function entriesFor(book: BookIndex): Entry[] {
  const known = entriesByBook.get(book);
  if (known) return known;
  const entries = book.skus.map(entryFor);
  entriesByBook.set(book, entries);
  return entries;
}

interface Asked {
  /** The whole question as one part number. Empty when it cannot be one. */
  key: string;
  text: string;
  words: string[];
}

const asked = (query: string): Asked => {
  const words = wordsOf(query).map(singular);
  const key = numberKey(query);
  // 12/2 and 3/4" are sizes. Without the slash they would turn up inside part numbers.
  const isNumber = !/[/"]/.test(query) && key.length > 1 && (/\d/.test(key) || words.length === 1);
  return { key: isNumber ? key : "", text: plain(query), words };
};

/** How well one number answers the question. 0 when it does not. */
function numberScore(number: string, key: string, exact: number): number {
  if (number === key) return exact;
  if (number.startsWith(key)) return exact - 200 - Math.min(number.length - key.length, 40);
  return key.length > 2 && number.includes(key) ? exact - 400 : 0;
}

/** "20" begins "20a", and not "200a": a size is not the start of a bigger one. */
const begins = (known: string, word: string): boolean =>
  known.startsWith(word) && !(/\d$/.test(word) && /\d/.test(known[word.length] ?? ""));

/** Every word asked for has to be there. Whole words count for more than beginnings. */
function wordScore(words: string[], among: string[]): number {
  let score = 0;
  for (const word of words) {
    if (among.includes(word)) score += 12;
    else if (among.some((known) => begins(known, word))) score += 5;
    else return 0;
  }
  return score;
}

function answer(entry: Entry, { key, text, words }: Asked): { score: number; via: string | null } {
  let score = 0;
  let via: string | null = null;
  const consider = (found: number, how: string | null) => {
    if (found > score) [score, via] = [found, how];
  };
  if (key) {
    for (const own of entry.own) consider(numberScore(own, key, 1000), null);
    for (const other of entry.others) consider(numberScore(other.key, key, 900), other.shown);
  }
  const described = wordScore(words, entry.words);
  if (described) consider(300 + described, null);
  for (const slang of entry.slang) {
    if (slang.text === text) consider(850, slang.shown);
    const said = wordScore(words, slang.text.split(" "));
    if (said) consider(290 + said, slang.shown);
  }
  // Words that are partly slang and partly description: "20 amp plug-on sp".
  if (score === 0 && words.length > 1) {
    const all = [...entry.words, ...entry.slang.flatMap((s) => s.text.split(" "))];
    const mixed = wordScore(words, all);
    if (mixed) consider(200 + mixed, null);
  }
  return { score, via };
}

/** Best answer first. An empty question finds nothing. */
export function searchItems(book: BookIndex, query: string, limit = 20): ItemHit[] {
  const question = asked(query);
  if (question.words.length === 0) return [];
  const entries = entriesFor(book);

  const found = entries
    .map((entry) => ({ entry, ...answer(entry, question) }))
    .filter((hit) => hit.score > 0);

  if (found.length === 0 && question.key.length > 3) {
    const lookalike = lookalikeKey(query);
    for (const entry of entries) {
      const { mpn, id } = entry.sku;
      if ([mpn, id].some((own) => lookalikeKey(own).startsWith(lookalike))) {
        found.push({ entry, score: 100, via: null });
      }
    }
  }

  return found
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.entry.stock - a.entry.stock ||
        a.entry.sku.mpn.localeCompare(b.entry.sku.mpn, "en", { numeric: true }),
    )
    .slice(0, limit)
    .map(({ entry, via }) => ({ sku: entry.sku, via }));
}

/** Accounts by name, number, trade, town or the people who write from them. */
export function searchAccounts(book: BookIndex, query: string, limit = 8): Customer[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return book.customers
    .map((customer) => {
      const name = customer.name.toLowerCase();
      const rest = [
        customer.id,
        customer.trade,
        ...customer.address,
        ...customer.domains,
        ...customer.contacts.flatMap((c) => [c.name, c.email]),
      ]
        .join(" ")
        .toLowerCase();
      const hit = words.every((word) => name.includes(word) || rest.includes(word));
      const score = !hit ? 0 : name.startsWith(words[0]) ? 3 : name.includes(words[0]) ? 2 : 1;
      return { customer, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.customer.name.localeCompare(b.customer.name))
    .slice(0, limit)
    .map(({ customer }) => customer);
}
