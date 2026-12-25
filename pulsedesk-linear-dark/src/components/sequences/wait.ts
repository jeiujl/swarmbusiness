import { duration, plural } from "@/lib/format";
import type { SequenceStep } from "@/lib/types";

/** Minutes in each unit a wait can be typed in, longest first. */
export const WAIT_UNITS = { day: 1440, hour: 60, minute: 1 } as const;
export type WaitUnit = keyof typeof WAIT_UNITS;
const UNITS = Object.keys(WAIT_UNITS) as WaitUnit[];

/** A year. Longer than that is a new sequence, not a wait. */
export const LONGEST_WAIT = 365 * WAIT_UNITS.day;

/** 2880 -> 2 days, 90 -> 90 minutes: the longest unit it is a whole number of. */
export function splitWait(minutes: number): { amount: number; unit: WaitUnit } {
  const unit = UNITS.find((name) => minutes > 0 && minutes % WAIT_UNITS[name] === 0) ?? "minute";
  return { amount: minutes / WAIT_UNITS[unit], unit };
}

/** "10 minutes", "2 days", "1 day 6 hours" */
export function waitWords(minutes: number): string {
  let left = minutes;
  const parts = UNITS.flatMap((unit) => {
    const amount = Math.floor(left / WAIT_UNITS[unit]);
    left %= WAIT_UNITS[unit];
    return amount > 0 ? [plural(amount, unit)] : [];
  });
  return parts.slice(0, 2).join(" ") || "no wait";
}

/** How far into the sequence a step is, as short as a label on a ruler: "10m", "2h", "6d". */
export function sinceStart(minutes: number): string {
  return minutes === 0 ? "0" : duration(minutes * 60_000);
}

/** The wait before a step, counted from the step before it or from the start. */
export function waitBefore(steps: readonly SequenceStep[], stepId: string): number {
  const i = steps.findIndex(({ id }) => id === stepId);
  return i === -1 ? 0 : steps[i].offsetMin - (steps[i - 1]?.offsetMin ?? 0);
}

/**
 * The new start times when the wait before one step changes. Every step after it moves
 * along, so changing one wait never eats into another.
 */
export function withWait(
  steps: readonly SequenceStep[],
  stepId: string,
  minutes: number,
): Pick<SequenceStep, "id" | "offsetMin">[] {
  const i = steps.findIndex(({ id }) => id === stepId);
  const shift = minutes - waitBefore(steps, stepId);
  if (i === -1 || shift === 0) return [];
  return steps.slice(i).map(({ id, offsetMin }) => ({ id, offsetMin: offsetMin + shift }));
}
