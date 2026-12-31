import { GROUPS, type Reading } from "@/lib/engine/amounts";
import type { Token } from "@/lib/engine/tokens";
import { isCount } from "@/lib/engine/traits";
import { singular } from "@/lib/engine/words";

/**
 * Lists that hold for one of several: "We are roughing 6 units. Each unit gets
 * 4 receptacles", "2 rooftops, per rooftop:", "that is per floor, 3 floors".
 */

export interface Several {
  n: number;
  /** "unit", in the singular. */
  word: string;
}

const PER = new Set(["each", "every", "per", "cada", "por"]);
/** What follows "each" when it stands for one of the things just counted: "each gets", "each one needs". */
const ONE_GETS = /^(?:one|gets?|needs?|takes?|has|have|requires?|will|:|lleva|necesita)$/;
/** "What is the price per unit" multiplies nothing. */
const COSTING = /^(?:price|prices|pricing|cost|costs|rate|quote|dollars|cheaper|discount|precio)$/;

/** "6 units", "2 rooftops". */
export function severalIn(tokens: Token[]): Several | null {
  const k = tokens.findIndex((token, i) => isCount(token) && token.n > 1 && GROUPS.has(tokens[i + 1]?.value ?? ""));
  return k < 0 ? null : { n: tokens[k].n, word: singular(tokens[k + 1].value) };
}

/**
 * The thing a list is for one of: "unit" for "each unit gets", "per unit:".
 * "Each gets" is about whatever was counted last, which `known` says.
 */
export function oneOf(tokens: Token[], known: Several | null): string | null {
  if (tokens.some(({ value }) => COSTING.test(value))) return null;
  for (const [i, token] of tokens.entries()) {
    if (!PER.has(token.value)) continue;
    const after = tokens[i + 1]?.value ?? "";
    if (GROUPS.has(after)) return singular(after);
    if (known && ONE_GETS.test(after)) return known.word;
  }
  return null;
}

/** What one of them gets, times all of them. */
export function forAll(reading: Reading, { n, word }: Several): Reading {
  if (reading.qty === null || reading.how) return reading;
  return { ...reading, qty: reading.qty * n, how: `${n} ${word}s with ${reading.qty} each` };
}
