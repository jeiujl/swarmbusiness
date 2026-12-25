import { lastDays, previousRange } from "./metrics";
import { addDays, dayOf, formatDate } from "./time";
import type { DateRange, DayKey, ResolvedCall } from "./types";

/** The stretches of time a report can cover, in days, shortest first. */
export const REPORT_PERIODS = [7, 30, 90] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];
export const DEFAULT_PERIOD: ReportPeriod = 30;

/** Offered from the first day. Anything longer waits until there is enough history to fill it. */
const ALWAYS_OFFERED: ReportPeriod = 30;

type Dated = Pick<ResolvedCall, "at">;

/** Whether the history goes back far enough to say anything about the whole of `range`. */
export function coversRange(calls: readonly Dated[], range: DateRange): boolean {
  return calls.some((call) => dayOf(call.at) <= range.from);
}

/** The periods on offer before anything is known about the history. */
export const USUAL_PERIODS: readonly ReportPeriod[] = REPORT_PERIODS.filter(
  (days) => days <= ALWAYS_OFFERED,
);

/** The periods worth choosing between, given how far back this shop's calls go. */
export function periodsFor(calls: readonly Dated[], today: DayKey): ReportPeriod[] {
  return REPORT_PERIODS.filter(
    (days) => days <= ALWAYS_OFFERED || coversRange(calls, lastDays(days, today)),
  );
}

/** The stretch before `range`, or null when the history does not cover all of it. */
export function comparableRange(calls: readonly Dated[], range: DateRange): DateRange | null {
  const before = previousRange(range);
  return coversRange(calls, before) ? before : null;
}

/** The period a link asks for with `?days=7`. Anything not on offer opens the usual one. */
export function readPeriod(
  value: string | null,
  offered: readonly ReportPeriod[] = REPORT_PERIODS,
): ReportPeriod {
  return offered.find((days) => String(days) === value) ?? DEFAULT_PERIOD;
}

/** "Nov 26 to Dec 25, 2026". The year is said twice only when the two ends disagree. */
export function formatRange({ from, to }: DateRange): string {
  if (from === to) return formatDate(to);
  const start = formatDate(from);
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${sameYear ? start.replace(/, \d{4}$/, "") : start} to ${formatDate(to)}`;
}

/** Every calendar day in `range`, first to last. */
export function daysIn({ from, to }: DateRange): DayKey[] {
  const days: DayKey[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}
