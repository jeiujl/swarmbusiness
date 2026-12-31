import { worth } from "@/lib/engine/numbers";
import type { Sku } from "@/lib/types";

/**
 * What a can, a jug or a pail holds, in fluid ounces, whatever it was written in.
 * Only so can "a gallon of yellow 77" be held against the quart we stock.
 */

const PRINTED = /(?:^|[ (])(\d{1,4}(?:\.\d{1,3})?|\d\/\d) ?-?(GAL(?:LONS?)?|QTS?|QUARTS?|PTS?|PINTS?|(?:FL ?)?OZ|ML)\b/i;

const EACH: Record<string, number> = { G: 128, Q: 32, P: 16, F: 1, O: 1, M: 0.033814 };

/** Goods sold by their size and not by what is in them. Two of the two gallon tank are no four gallon tank. */
const HOLDS_NOTHING = /\b(?:TANKS?|HEATERS?|VACS?|VACUUMS?|SPRAYERS?|PUMPS?|SEPARATORS?|COOLERS?)\b/i;

const tidy = (n: number) => String(Math.round(n * 100) / 100);

export const ouncesOf = (value: string, each: number): number => Math.round(worth(value) * each * 1000) / 1000;

/** The volume in some words: "nu-brite, 5 gallon". */
export function volumeIn(words: string): number | null {
  const said = PRINTED.exec(words);
  return said && ouncesOf(said[1], EACH[said[2][0].toUpperCase()]);
}

/** What one of ours holds, going by its description. */
export const holds = ({ description }: Sku): number | null => volumeIn(description);

/** Whether it is sold for what is in it. A tank is not. */
export const isPoured = ({ description }: Sku): boolean => !HOLDS_NOTHING.test(description);

/** 128 as "1 gal", 64 as "2 qt", 12 as "12 oz". */
export function volumeWords(ounces: number): string {
  if (ounces >= 128) return `${tidy(ounces / 128)} gal`;
  if (!Number.isInteger(ounces)) return `${Math.round(ounces / EACH.M)} ml`;
  if (ounces % 32 === 0) return `${ounces / 32} qt`;
  return ounces % 16 === 0 ? `${ounces / 16} pt` : `${ounces} oz`;
}
