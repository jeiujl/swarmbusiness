import type { Sequence, SequenceEnrollment, SequenceStep } from "@/lib/types";
import { clamp } from "@/lib/utils";
import { touchTimes } from "./touch-times";

export type StepStanding =
  /** It went out. */
  | { state: "sent"; at: number }
  /** The one they are waiting for. */
  | { state: "next"; at: number }
  | { state: "later"; at: number }
  /** For somebody who is not in it: when it would go out if they went in now. */
  | { state: "would"; at: number }
  /** Waits until somebody resumes them or turns the sequence on. */
  | { state: "held" }
  /** They replied, or it ended early. */
  | { state: "never" };

export interface Passage {
  /** When they went in. Null for somebody who never did. */
  startedAt: number | null;
  steps: StepStanding[];
  /** How much of the wait before each step has gone by, 0 to 1. */
  waited: number[];
  /** The step whose wait is running right now. */
  runningStep: number | null;
}

/** One person's way through a sequence, or how it would go if they went in now. */
export function passageOf(
  { id, steps, active }: Pick<Sequence, "id" | "steps" | "active">,
  enrolled: SequenceEnrollment | undefined,
  now: number,
): Passage {
  if (enrolled?.sequenceId !== id) {
    return {
      startedAt: null,
      steps: touchTimes(steps, now).map((at) => ({ state: "would", at })),
      waited: steps.map(() => 0),
      runningStep: null,
    };
  }
  const { enrolledAt, stepIndex, status } = enrolled;
  const times = touchTimes(steps, enrolledAt, stepIndex, now);
  const isOver = status === "replied" || status === "finished";
  const isRunning = status === "active" && active;

  const standingOf = (_: SequenceStep, i: number): StepStanding => {
    if (i < stepIndex) return { state: "sent", at: times[i] };
    if (isOver) return { state: "never" };
    if (!isRunning) return { state: "held" };
    return { state: i === stepIndex ? "next" : "later", at: times[i] };
  };
  const waitedFor = (_: SequenceStep, i: number): number => {
    if (i < stepIndex) return 1;
    if (i > stepIndex || !isRunning) return 0;
    const from = i > 0 ? times[i - 1] : enrolledAt;
    return times[i] > from ? clamp((now - from) / (times[i] - from), 0, 1) : 1;
  };
  return {
    startedAt: enrolledAt,
    steps: steps.map(standingOf),
    waited: steps.map(waitedFor),
    runningStep: isRunning && stepIndex < steps.length ? stepIndex : null,
  };
}
