import type { Token } from "@/lib/engine/tokens";
import { SUPPLIES } from "@/lib/engine/figures";
import { isMeasure } from "@/lib/engine/units";

/** "Quote 100, 250 and 500 of RAC-2123": one thing to be priced at several counts, of which they will order one. */

const QUOTED = /^(?:quot(?:e|es|ing|ation)|pric(?:e|es|ing)|costs?|breaks?|tiers?|qty|quantity|quantities)$/;
const BETWEEN = /^(?:,|\/|and|or|&|y|o|then|at)$/;
/** How far from the counts the word about the price may stand. */
const NEAR = 12;
/** 1/2, 3/4, 5/8 and 1/16 are sizes, whatever stands around them. */
const FRACTION = /^\d{1,2}\/(?:2|4|8|16|32|64)$/;

export interface PricedAt {
  counts: number[];
  unit: Token["unit"];
  /** The token after the last of them. */
  next: number;
}

/** The figures a token holds: 100, and both of "25/50". "26-0418" is the number of a paper. */
function figuresOf({ kind, value, n, unit }: Token): number[] {
  if (kind !== "number" || isMeasure(unit)) return [];
  if (Number.isInteger(n) && n > 0) return [n];
  return /^[1-9]\d{0,4}\/[1-9]\d{0,4}$/.test(value) && !FRACTION.test(value) ? value.split("/").map(Number) : [];
}

/** "100, 250 and 500", from the first of them on. */
export function pricedAt(tokens: Token[], k: number): PricedAt | null {
  if (figuresOf(tokens[k]).length === 0) return null;
  const value = (i: number) => tokens[i]?.value ?? "";
  // "QO120 at 25 and 100 pcs": nobody orders at a count.
  const isAt = value(k - 1) === "at" || /^(?:lots|quantities|qtys?)$/.test(value(k - 2));
  if (!isAt && !tokens.slice(Math.max(0, k - NEAR), k + NEAR).some(({ value }) => QUOTED.test(value))) return null;
  const skipped = (i: number) => (BETWEEN.test(value(i)) ? (BETWEEN.test(value(i + 1)) ? i + 2 : i + 1) : i);
  /** The grouper took out the stroke in "10 / 50 / 100". */
  const isParted = (i: number) => tokens[i] !== undefined && tokens[i - 1].next !== tokens[i].at;
  const counts: number[] = [];
  let unit: Token["unit"] = null;
  let next = k;
  for (let at = k; tokens[at]; at = skipped(next)) {
    const own = figuresOf(tokens[at]);
    if (own.length === 0 || own.some((n, i) => n <= (i > 0 ? own[i - 1] : (counts.at(-1) ?? 0)))) break;
    counts.push(...own);
    unit ??= tokens[at].unit;
    next = tokens[at + 1]?.unit && tokens[at + 1].kind !== "number" && !isMeasure(tokens[at + 1].unit) ? at + 2 : at + 1;
    if (skipped(next) === next && !isParted(next)) break;
  }
  if (counts.length < 2 || counts.every((n) => SUPPLIES.has(n))) return null;
  // "15, 20 and 30 amp", "MERV 8, 11 and 13" are sizes, and so are "10, 12 and 14 thhn".
  const [behind, ahead] = [tokens[skipped(next)], !isAt && BETWEEN.test(value(k - 1)) ? tokens[k - 2] : undefined];
  if (skipped(next) > next && behind && /^(?:fact|number|part|code)$/.test(behind.kind)) return null;
  const isPlain = unit !== null || counts.every((n) => n >= 25 && n % 25 === 0);
  if (ahead && ahead.kind !== "chat" && ahead.kind !== "sign" && !isPlain) return null;
  const names = tokens[next] && /^(?:word|brand|unknown|fact|code)$/.test(tokens[next].kind);
  return names && !isPlain ? null : { counts, unit, next };
}

/** "100, 250 and 500". */
export const listed = (counts: number[]): string => `${counts.slice(0, -1).join(", ")} and ${counts.at(-1)}`;
