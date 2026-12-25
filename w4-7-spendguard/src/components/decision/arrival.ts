import type { CSSProperties } from "react";

/**
 * The timing of a request's arrival, in milliseconds: its row opens, the twelve ticks rise in rule order, then the
 * stamp lands. Components take an `arriving` prop and use these, so every screen plays the same 900 ms.
 */
export const ARRIVAL = {
  rowMs: 180,
  firstTickAt: 120,
  tickEvery: 42,
  stampAt: 700,
  totalMs: 900,
} as const;

/** When the tick in this position starts to rise. */
export function tickDelay(index: number): number {
  return ARRIVAL.firstTickAt + index * ARRIVAL.tickEvery;
}

/** Sets the delay that the `arrive-*` utilities in globals.css wait for. */
export function arriveAfter(ms: number): CSSProperties {
  return { "--arrive-delay": `${ms}ms` } as CSSProperties;
}
