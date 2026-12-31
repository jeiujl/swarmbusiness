import type { BookIndex } from "@/lib/book";
import { bare } from "@/lib/engine/text";
import { roundPrice } from "@/lib/pricing";
import type { Sku, Uom } from "@/lib/types";

/**
 * Whether a part somebody writes down is one of ours. The browser and the server
 * both ask here, so a part bought in on a screen has the same floor when it is filed.
 */

export type Part = Pick<Sku, "mpn" | "brand" | "uom">;

/** "TH 8" inside of a longer number says nothing. Five characters are hardly there by chance. */
const LONG_ENOUGH = 5;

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

/** The number itself, and every run of whole words in it: "QO-120 breaker" holds QO120. */
function numbersIn(mpn: string): string[] {
  const words = mpn.toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  const runs = words.flatMap((_, from) => words.slice(from).map((_, more) => words.slice(from, from + more + 1).join("")));
  return [...new Set([bare(mpn), ...runs.filter((run) => run.length >= LONG_ENOUGH)])];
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

/**
 * Our item with this part number, whoever is said to make it. A maker's name is
 * quickly written another way, and then a cost somebody typed would be the only one.
 * Should there be several, the dearest: a floor is there to hold.
 */
export function onFile(book: BookIndex, { mpn, uom }: Pick<Part, "mpn" | "uom">): OnFile | null {
  const byNumber = itemsByNumber(book);
  const found = numbersIn(mpn)
    .flatMap((number) => byNumber.get(number) ?? [])
    .map((item): OnFile => ({ item, cost: costBy(item, uom) }));
  return found.reduce<OnFile | null>((dearest, one) => (dearest && (dearest.cost ?? 0) >= (one.cost ?? 0) ? dearest : one), null);
}

/** What to say about a part we have, by a unit our file has no cost for. */
export const needsOwnUnit = ({ item }: OnFile): string =>
  `Our file has ${item.brand} ${item.mpn} by ${item.uom}. Give what it costs by ${item.uom}`;

/** "Square D" and "Square D Company" are one maker, and so is the code our ids begin with. */
function madeBy({ id, brand }: Sku, maker: string): boolean {
  const [ours, theirs] = [bare(brand), bare(maker)];
  if (!theirs) return false;
  return ours.startsWith(theirs) || theirs.startsWith(ours) || bare(id.slice(0, id.indexOf("-"))) === theirs;
}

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
