import { nextFollowUpTime } from "@/lib/data/calendar";
import type { SequenceEnrollment, SequenceStep } from "@/lib/types";

const MINUTE = 60_000;
/** Touches held back overnight must not land on top of each other in the morning. */
const BETWEEN_TOUCHES = 180 * MINUTE;

type Waits = readonly Pick<SequenceStep, "offsetMin">[];

/**
 * When each touch really goes out for someone enrolled at `enrolledAt`: only in the
 * hours when a follow-up may go out, and never two in a row within three hours. The
 * ones from `stepIndex` on have not gone out yet, so they cannot lie before `now`.
 */
export function touchTimes(
  steps: Waits,
  enrolledAt: number,
  stepIndex = 0,
  now = enrolledAt,
): number[] {
  const times: number[] = [];
  steps.forEach(({ offsetMin }, i) => {
    const earliest = [
      enrolledAt + offsetMin * MINUTE,
      i >= stepIndex ? now : -Infinity,
      i > 0 ? times[i - 1] + BETWEEN_TOUCHES : -Infinity,
    ];
    times.push(nextFollowUpTime(Math.max(...earliest)));
  });
  return times;
}

/** When someone's next touch goes out if nothing stops it. One that is overdue goes out next. */
export function nextTouchAt(
  steps: Waits,
  { enrolledAt, stepIndex }: Pick<SequenceEnrollment, "enrolledAt" | "stepIndex">,
  now: number,
): number | null {
  return touchTimes(steps, enrolledAt, stepIndex, now)[stepIndex] ?? null;
}
