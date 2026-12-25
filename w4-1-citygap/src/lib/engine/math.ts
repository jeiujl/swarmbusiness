export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 0 at `from`, 1 at `to`, straight line between. `from` may be larger than `to`. */
export function scale(value: number, from: number, to: number): number {
  if (from === to) return value >= to ? 1 : 0;
  return clamp((value - from) / (to - from), 0, 1);
}

/** Like `scale`, on a logarithmic axis. */
export function scaleLog(value: number, from: number, to: number): number {
  if (value <= 0) return 0;
  return scale(Math.log(value), Math.log(from), Math.log(to));
}

export function sum(values: Iterable<number>): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}

/** The middle value, or null when there is none. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Whether a value passes a limit once both are rounded as people see them, so no figure contradicts its verdict. */
export function exceeds(value: number, limit: number, step: number): boolean {
  return Math.round(value / step) > Math.round(limit / step);
}

/** a ÷ b, or 0 when b is 0. */
export function ratio(a: number, b: number): number {
  return b === 0 ? 0 : a / b;
}

/** Interest halves every `halfDistance` and stops at `maxDistance`. */
export function distanceWeight(distance: number, halfDistance: number, maxDistance: number): number {
  return distance > maxDistance ? 0 : 0.5 ** (distance / halfDistance);
}
