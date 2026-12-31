import { unitWord } from "@/lib/engine/units";
import type { Sku, Uom } from "@/lib/types";

/** What can be sold in parts of one, and which items are counted and priced the same way. */

/** Cut to length, or weighed. Everything else goes out whole. */
export const isCut = (uom: Uom): boolean => uom === "FT" || uom === "LB";

/** Digits after the point in a count of these. */
export const qtyDecimals = (uom: Uom | undefined): number => (uom && isCut(uom) ? 2 : 0);

/** "by the roll", for a sentence about a price or a cost. */
export const byUnit = (uom: Uom): string => `by the ${uom === "FT" ? "foot" : uom === "LB" ? "pound" : unitWord(uom, 1)}`;

/** A count as it can be sold: 12.5 ft of wire, and never half a breaker. */
export function soldQty(uom: Uom, qty: number): number {
  const parts = 10 ** qtyDecimals(uom);
  return Math.max(1, Math.round((qty + 1e-9) * parts)) / parts;
}

/** A count and a price for one of these mean the same for the other. */
export const soldAlike = (a: Sku, b: Sku): boolean =>
  a.uom === b.uom && a.pack?.qty === b.pack?.qty && a.pack?.unit === b.pack?.unit;
