import type { Cents } from "@/lib/types";

/** How much higher one amount is than another, in percent with one decimal: 38.2, or -4 when it is lower. */
export function percentChange(from: Cents, to: Cents): number {
  // A tiny decrease rounds to -0. Adding zero makes it plain 0, which is also what it becomes once saved as JSON.
  return Math.round(((to - from) / from) * 1000) / 10 + 0;
}
