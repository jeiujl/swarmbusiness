import type { BookIndex } from "@/lib/book";
import { bare as bareText } from "@/lib/engine/text";
import { roundPrice } from "@/lib/pricing";
import type { Sku, Uom } from "@/lib/types";
import { byUnit } from "@/lib/units-sold";

/**
 * Whether a part somebody writes down is one of ours. The browser and the server
 * both ask here, so a part bought in on a screen has the same floor when it is filed.
 */

export type Part = Pick<Sku, "mpn" | "brand" | "uom">;

/** "TH 8" inside of a longer number says nothing by itself. Five characters are hardly there by chance. */
const LONG_ENOUGH = 5;

/** Cyrillic and Greek letters that look like ours. "R410А" reads the same to a person whichever A is in it. */
const ALIKE = new Map([..."АВЕКМНОРСТУХІЅЈΑΒΕΖΗΙΚΜΝΟΡΤΥΧ"].map((letter, i) => [letter, "ABEKMHOPCTYXISJABEZHIKMNOPTYX"[i]]));
const plain = (text: string) => text.normalize("NFKC").toUpperCase().replace(/[Ͱ-ӿ]/g, (letter) => ALIKE.get(letter) ?? letter);
const bare = (text: string) => bareText(plain(text));

const numbers = new WeakMap<BookIndex, Map<string, Sku[]>>();

/** Our items by their part number and by their id, without spaces and dashes. */
function itemsByNumber(book: BookIndex): Map<string, Sku[]> {
  const known = numbers.get(book);
  if (known) return known;
  const items = new Map<string, Sku[]>();
  for (const sku of book.skus) {
    for (const number of new Set([bare(sku.mpn), bare(sku.id)])) {
      if (number) items.set(number, [...(items.get(number) ?? []), sku]);
    }
  }
  numbers.set(book, items);
  return items;
}

/** Every run of whole words, written together: "QO-120 breaker" holds QO, 120, QO120, 120BREAKER and so on. */
function runsOf(text: string): string[] {
  const words = plain(text).split(/[^A-Z0-9]+/).filter(Boolean);
  return words.flatMap((_, from) => words.slice(from).map((_, more) => words.slice(from, from + more + 1).join("")));
}

/** What one of these costs us by another unit: a roll of 500 ft at $71.50 is $0.143 a foot. Null without a way to tell. */
export function costBy({ cost, uom, pack }: Pick<Sku, "cost" | "uom" | "pack">, unit: Uom): number | null {
  if (uom === unit) return cost;
  return pack?.unit === unit ? roundPrice(cost / pack.qty) : null;
}

export interface OnFile {
  item: Sku;
  /** What our file says one costs, by the unit that was asked for. Null when the file cannot say. */
  cost: number | null;
}

/** "Square D" and "Square D Company" are one maker, and so is the code our ids begin with. */
function madeBy({ id, brand }: Sku, maker: string): boolean {
  const [ours, theirs] = [bare(brand), bare(maker)];
  if (!theirs) return false;
  return ours.startsWith(theirs) || theirs.startsWith(ours) || bare(id.slice(0, id.indexOf("-"))) === theirs;
}

/**
 * Every item of ours that a part number names, whoever is said to make it, the dearest
 * first and those without a cost by this unit last. A maker's name is quickly written
 * another way, and then a cost somebody typed would be the only one. A short number
 * needs its maker beside it, or a "10 AMP FUSE" would be every part we have as 10.
 */
export function allOnFile(book: BookIndex, { mpn, brand, uom }: Part): OnFile[] {
  const byNumber = itemsByNumber(book);
  // A number of ours, letter for letter, is that item: "EL90-EMT-125" is an elbow and not the EMT-125 inside it.
  const whole = byNumber.get(bare(mpn));
  const makers = new Set([...runsOf(brand), ...runsOf(mpn)]);
  const isNamed = (item: Sku) => madeBy(item, brand) || makers.has(bare(item.brand));
  const items = whole ?? runsOf(mpn).flatMap((number) => {
    const found = byNumber.get(number) ?? [];
    return number.length >= LONG_ENOUGH ? found : found.filter(isNamed);
  });
  return [...new Set(items)]
    .map((item): OnFile => ({ item, cost: costBy(item, uom) }))
    .sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1));
}

/** The one that counts for the price. Should there be several, the dearest: a floor is there to hold. */
export const onFile = (book: BookIndex, part: Part): OnFile | null => allOnFile(book, part)[0] ?? null;

/** An item the part number names although our file cannot say what it costs by this unit. */
export const withoutCost = (found: OnFile[]): OnFile | null => found.find(({ cost }) => cost === null) ?? null;

/** What to say about a part we have, by a unit our file has no cost for. */
export const needsOwnUnit = ({ item }: OnFile): string =>
  `Our file has ${item.brand} ${item.mpn} ${byUnit(item.uom)}. Give what it costs ${byUnit(item.uom)}`;

/** The same for whoever may not go on with it. A manager may know that it is another maker's part. */
export const leftToManager = (found: OnFile): string =>
  `${needsOwnUnit(found)}. If this is another part, a manager can file it`;

/** Whether this is our very item, and not one of another maker or one that only names it, such as a cover for it. */
export const isSamePart = (ours: Sku, { mpn, brand }: Pick<Part, "mpn" | "brand">): boolean =>
  [bare(ours.mpn), bare(ours.id)].includes(bare(mpn)) && madeBy(ours, brand);

/** One maker and number, for finding two items that are the same part. */
export const partOf = ({ mpn, brand }: Pick<Part, "mpn" | "brand">): string => `${bare(brand)} ${bare(mpn)}`;

const inWords = ({ brand, mpn, uom }: Part) => `${brand} ${mpn}, sold by ${uom}`;

/** What to say when a line names one of our items and describes another part or unit. Null when they agree. */
export function saysOtherwise(ours: Sku, line: Part): string | null {
  if (partOf(ours) === partOf(line) && ours.uom === line.uom) return null;
  return `Our file has ${ours.id} as ${inWords(ours)}. This line says ${inWords(line)}. Load the same price file on both sides`;
}
