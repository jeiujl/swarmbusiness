import type { EntryKind } from "@/lib/history/types";

/* What handing errands over is worth. Every input is the visitor's own to change. */

export type RoiInput = {
  /** What an hour of their time is worth, in dollars. */
  hourly: number;
  /** How often each errand comes up, per month. */
  times: Partial<Record<EntryKind, number>>;
  /** Minutes each takes by hand. Falls back to TIME_BY_HAND. */
  minutes?: Partial<Record<EntryKind, number>>;
  /** Dollars per month for the plan. */
  cost: number;
};

export type RoiResult = {
  minutes: number;
  hours: number;
  /** Dollars per month. */
  value: number;
  net: number;
  /** Value for each dollar spent. Infinity on the free plan. */
  multiple: number;
  /** Days until a month's plan has paid for itself. Null when it never does. */
  paybackDays: number | null;
};

/** Reading a reply and saying yes still takes a moment, so it isn't counted as saved. */
export const MINUTES_PER_ERRAND_WITH_TEXTPILOT = 0.5;
