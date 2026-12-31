import type { BookIndex } from "@/lib/book";
import { bare } from "@/lib/engine/text";
import type { Sku } from "@/lib/types";

/** Whether a part somebody writes down is one of ours, and whether they write it the way our file has it. */

export type Part = Pick<Sku, "mpn" | "brand" | "uom">;

const numbers = new WeakMap<BookIndex, Map<string, Sku[]>>();

function itemsByNumber(book: BookIndex): Map<string, Sku[]> {
  const known = numbers.get(book);
  if (known) return known;
  const items = new Map<string, Sku[]>();
  for (const sku of book.skus) items.set(bare(sku.mpn), [...(items.get(bare(sku.mpn)) ?? []), sku]);
  numbers.set(book, items);
  return items;
}

/** "Square D" and "Square D Company" are one maker, and so is the code our ids begin with. */
function madeBy({ id, brand }: Sku, maker: string): boolean {
  const [ours, theirs] = [bare(brand), bare(maker)];
  return ours.startsWith(theirs) || theirs.startsWith(ours) || bare(id.slice(0, id.indexOf("-"))) === theirs;
}

/** Our item with this maker and number, however they are typed. The dearest, should there be several. */
export function itemOnFile(book: BookIndex, { mpn, brand }: Pick<Part, "mpn" | "brand">): Sku | null {
  const found = (itemsByNumber(book).get(bare(mpn)) ?? []).filter((sku) => madeBy(sku, brand));
  return found.reduce<Sku | null>((dearest, sku) => (dearest && dearest.cost >= sku.cost ? dearest : sku), null);
}

/** One maker and number, for finding two items that are the same part. */
export const partOf = ({ mpn, brand }: Pick<Part, "mpn" | "brand">): string => `${bare(brand)} ${bare(mpn)}`;

const inWords = ({ brand, mpn, uom }: Part) => `${brand} ${mpn}, sold by ${uom}`;

/** What to say when a line names one of our items and describes another part or unit. Null when they agree. */
export function saysOtherwise(ours: Sku, line: Part): string | null {
  if (partOf(ours) === partOf(line) && ours.uom === line.uom) return null;
  return `Our file has ${ours.id} as ${inWords(ours)}. This line says ${inWords(line)}. Load the same price file on both sides`;
}
