import type { Attrs, CategoryId, Sku, SubstituteGrade, Uom } from "@/lib/types";

/**
 * The catalog is written as tables: a family holds what its items share, a row
 * holds what makes one item different. That keeps 750 items small enough to
 * ship to the browser and easy to check against a price sheet.
 */

/** On hand at Rockford, Madison and Dubuque. */
export type OnHand = readonly [rockford: number, madison: number, dubuque: number];

/** An item we stock that can stand in: its house number, how good a swap it is, and why. */
export type Sub = readonly [skuId: string, grade: SubstituteGrade, note: string];

/** Another maker's number our item replaces. */
export type Cross = readonly [brand: string, mpn: string];

export interface Family {
  /** Vendor code, the first part of the house number: "SQD". */
  code: string;
  brand: string;
  category: CategoryId;
  kind: string;
  /** EA when absent. */
  uom?: Uom;
  pack?: Sku["pack"];
  leadDays: number;
  /** Published list price as a multiple of our cost. */
  listAt: number;
  compliance?: Sku["compliance"];
}

/** What a row adds to its family, or changes about it. */
export interface Own extends Partial<Family> {
  aliases?: string[];
  subs?: Sub[];
  replaces?: Cross[];
}

/** Vendor code and part number, without the slashes and plus signs that do not survive in an address. */
export const houseNumber = (code: string, mpn: string): string =>
  `${code}-${mpn}`.replace(/\+/g, "").replace(/[\s/]+/g, "-");

export function item(
  family: Family,
  mpn: string,
  description: string,
  attrs: Attrs,
  cost: number,
  [RFD, MSN, DBQ]: OnHand,
  own: Own = {},
): Sku {
  const all = { ...family, ...own };
  return {
    id: houseNumber(all.code, mpn),
    mpn,
    brand: all.brand,
    description,
    kind: all.kind,
    category: all.category,
    attrs,
    uom: all.uom ?? "EA",
    pack: all.pack,
    cost,
    list: Math.round(cost * all.listAt * 100) / 100,
    stock: { RFD, MSN, DBQ },
    leadDays: all.leadDays,
    aliases: own.aliases ?? [],
    subs: (own.subs ?? []).map(([skuId, grade, note]) => ({ skuId, grade, note })),
    replaces: (own.replaces ?? []).map(([brand, number]) => ({ brand, mpn: number })),
    compliance: all.compliance,
  };
}

/** One row of a mixed shelf, where every item names its own kind. */
export type Row = readonly [
  mpn: string,
  kind: string,
  description: string,
  attrs: Attrs,
  cost: number,
  stock: OnHand,
  aliases: string[],
  own?: Own,
];

/** Items alike in maker and price level but not in what they are. */
export const shelf = (family: Omit<Family, "kind">, rows: Row[], shared: Attrs = {}): Sku[] =>
  rows.map(([mpn, kind, description, attrs, cost, stock, aliases, own]) =>
    item({ ...family, kind }, mpn, description, { ...shared, ...attrs }, cost, stock, { aliases, ...own }),
  );

/** "3" as "003", the way fuse makers print ampere ratings. */
export const pad3 = (n: number): string => String(n).padStart(3, "0");
