import { GROUPS, type Reading } from "@/lib/engine/amounts";
import type { Token } from "@/lib/engine/tokens";
import { isCount } from "@/lib/engine/traits";
import { singular } from "@/lib/engine/words";

/** "We are roughing 6 units. Each unit gets 4 receptacles": a list that holds for one of several. */

export interface Several {
  n: number;
  /** "unit", in the singular. */
  word: string;
}

const PER = new Set(["each", "every", "per", "cada", "por"]);

/** "6 units", "2 rooftops". */
export function severalIn(tokens: Token[]): Several | null {
  const k = tokens.findIndex((token, i) => isCount(token) && token.n > 1 && GROUPS.has(tokens[i + 1]?.value ?? ""));
  return k < 0 ? null : { n: tokens[k].n, word: singular(tokens[k + 1].value) };
}

/** "Each unit gets", "per rooftop:", in front of any goods. */
export function isForOne(tokens: Token[], { word }: Several, isGoods: (token: Token) => boolean): boolean {
  const at = tokens.findIndex((token, i) => PER.has(token.value) && singular(tokens[i + 1]?.value ?? "") === word);
  return at >= 0 && !tokens.slice(0, at).some(isGoods);
}

/** What one of them gets, times all of them. */
export function forAll(reading: Reading, { n, word }: Several): Reading {
  if (reading.qty === null || reading.how) return reading;
  return { ...reading, qty: reading.qty * n, how: `${n} ${word}s with ${reading.qty} each` };
}
