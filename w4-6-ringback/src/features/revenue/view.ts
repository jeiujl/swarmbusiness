import { callsInRange, isMissed, lastDays, summarize } from "@/lib/metrics";
import { comparableRange, type ReportPeriod } from "@/lib/period";
import {
  busiestTime,
  missedByWeekHour,
  missedCallEndings,
  missedOverTime,
  recoveryFunnel,
  revenueByKind,
  splitByHours,
  textBackBins,
  textBackSpeed,
} from "@/lib/trends";
import type { CallType, DayKey, ResolvedCall, WeekHours } from "@/lib/types";

/** The call types a missed call can have, for links into the log. */
export const MISSED_TYPES: readonly CallType[] = [
  "missed_on_job",
  "missed_after_hours",
  "voicemail",
];

export interface RevenueInput {
  calls: readonly ResolvedCall[];
  hours: WeekHours;
  days: ReportPeriod;
  today: DayKey;
}

export type RevenueView = ReturnType<typeof revenueView>;

/** Every figure on the dashboard, from one set of calls. */
export function revenueView({ calls, hours, days, today }: RevenueInput) {
  const range = lastDays(days, today);
  const inRange = callsInRange(calls, range);
  const before = comparableRange(calls, range);
  const metrics = summarize(inRange);
  return {
    days,
    range,
    metrics,
    /** The same number of days right before these, when the history has all of them. */
    before: before && summarize(callsInRange(calls, before)),
    funnel: recoveryFunnel(metrics),
    split: splitByHours(inRange),
    overTime: missedOverTime(inRange, range),
    week: missedByWeekHour(inRange, hours),
    busiest: busiestTime(inRange),
    speed: textBackSpeed(inRange),
    bins: textBackBins(inRange),
    kinds: revenueByKind(inRange),
    endings: missedCallEndings(metrics),
    hours,
    quiet: !inRange.some(isMissed),
  };
}
