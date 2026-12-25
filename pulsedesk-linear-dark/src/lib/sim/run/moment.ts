/** What a run looks like at one moment: while it plays, and when somebody walks back through it. */

import { SIM_STEP_KEYS, type SimMessage, type SimStep, type SimStepKey } from "@/lib/sim/types";
import { type RunPlan, endOf } from "./plan";

export interface Moment {
  steps: SimStep[];
  /** The texts sent so far. */
  transcript: SimMessage[];
}

function stepAt(plan: RunPlan, key: SimStepKey, ms: number): SimStep {
  const { atMs, ms: length } = plan.timing[key];
  const { usually, before, during, after, found, isSkipped } = plan.words[key];
  const step = { key, atMs, ms: length };
  if (ms < atMs) {
    const isKnown = ms >= endOf(plan, "understand");
    return { ...step, state: "pending", label: isKnown ? before : usually, detail: "" };
  }
  if (isSkipped) return { ...step, state: "skipped", label: before, detail: found };
  if (ms < atMs + length) return { ...step, state: "active", label: during, detail: "" };
  return { ...step, state: "done", label: after, detail: found };
}

export function momentAt(plan: RunPlan, ms: number): Moment {
  return {
    steps: SIM_STEP_KEYS.map((key) => stepAt(plan, key, ms)),
    transcript: plan.transcript.filter(({ atMs }) => atMs <= ms),
  };
}

/** The next moment that looks different, or the end. */
export function nextChange(plan: RunPlan, ms: number): number {
  const changes = [
    ...SIM_STEP_KEYS.map((key) => endOf(plan, key)),
    ...plan.transcript.map(({ atMs }) => atMs),
  ];
  return Math.min(plan.totalMs, ...changes.filter((at) => at > ms));
}
