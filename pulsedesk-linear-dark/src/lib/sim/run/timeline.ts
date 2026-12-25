/** How long each step takes. Uneven on purpose: looking up a number is quick, writing a text is not. */

import { SIM_STEP_KEYS, type SimKind, type SimOutcome, type SimStepKey } from "@/lib/sim/types";
import { seededRandom } from "@/lib/utils";

type Pace = Record<SimStepKey, number>;

/**
 * Milliseconds. The first text goes out at about one second in every one of these: at
 * the end of "identify" after a missed call, and at the end of "understand" for a form,
 * because a form already says what they need. What a decline skips takes no time.
 */
const PACE: Record<SimOutcome, Record<SimKind, Pace>> = {
  booked: {
    missed_call: { capture: 230, identify: 790, understand: 690, qualify: 810, calendar: 550, book: 440, confirm: 350 },
    web_lead: { capture: 210, identify: 330, understand: 480, qualify: 960, calendar: 680, book: 600, confirm: 520 },
  },
  handoff: {
    missed_call: { capture: 230, identify: 790, understand: 760, qualify: 620, calendar: 480, book: 600, confirm: 380 },
    web_lead: { capture: 210, identify: 330, understand: 480, qualify: 780, calendar: 640, book: 800, confirm: 540 },
  },
  declined: {
    missed_call: { capture: 230, identify: 790, understand: 900, qualify: 1090, calendar: 0, book: 0, confirm: 780 },
    web_lead: { capture: 210, identify: 330, understand: 480, qualify: 1440, calendar: 0, book: 0, confirm: 1320 },
  },
};

/** No two runs take equally long. */
const SLOWEST = 1.06;
const QUICKEST = 0.96;

export interface Timing {
  atMs: number;
  ms: number;
}

/** The same seed gives the same times. */
export function timeline(
  kind: SimKind,
  outcome: SimOutcome,
  seed: number,
): { steps: Record<SimStepKey, Timing>; totalMs: number } {
  const random = seededRandom(seed);
  const pace = PACE[outcome][kind];
  let atMs = 0;
  const steps = {} as Record<SimStepKey, Timing>;
  for (const key of SIM_STEP_KEYS) {
    const ms = Math.round(pace[key] * (QUICKEST + random() * (SLOWEST - QUICKEST)));
    steps[key] = { atMs, ms };
    atMs += ms;
  }
  return { steps, totalMs: atMs };
}
