import { addDays, dayOf, daysBetween } from "./time";
import type { DateRange, DayKey, ResolvedCall } from "./types";

/** The last `days` calendar days, ending on (and including) `today`. */
export function lastDays(days: number, today: DayKey): DateRange {
  return { from: addDays(today, 1 - days), to: today };
}

/** The equally long stretch right before `range`. */
export function previousRange(range: DateRange): DateRange {
  const length = daysBetween(range.from, range.to) + 1;
  return { from: addDays(range.from, -length), to: addDays(range.from, -1) };
}

export function callsInRange<T extends Pick<ResolvedCall, "at">>(
  calls: readonly T[],
  range: DateRange,
): T[] {
  return calls.filter((call) => {
    const day = dayOf(call.at);
    return day >= range.from && day <= range.to;
  });
}

/** Nobody picked up: rang out or went to voicemail. Spam is not a missed call. */
export function isMissed(call: Pick<ResolvedCall, "disposition">): boolean {
  return call.disposition === "missed" || call.disposition === "voicemail";
}

/** The caller texted back about real work. Wrong numbers and opt-outs do not count. */
export function isRecovered(
  call: Pick<ResolvedCall, "disposition" | "replied" | "result">,
): boolean {
  return isMissed(call) && call.replied && call.result === "job";
}

/** Work the shop would have lost. A moved visit was already won, so it never counts. */
export function isRecoveredBooking(call: ResolvedCall): boolean {
  return isRecovered(call) && call.job?.status === "booked" && !call.job.rescheduled;
}

export interface Metrics {
  totalCalls: number;
  answered: number;
  spam: number;
  /** Rang out plus voicemail. */
  missed: number;
  missedOnJob: number;
  missedAfterHours: number;
  voicemail: number;
  /** Missed calls outside business hours, voicemails included. */
  afterHours: number;
  /** `afterHours` over `missed`. */
  afterHoursShare: number;
  textedBack: number;
  conversations: number;
  /** `conversations` over `missed`. */
  recoveryRate: number;
  booked: number;
  /** Existing visits rebooked by text. Shown, never counted as recovered. */
  moved: number;
  quoted: number;
  callbacks: number;
  lost: number;
  noReply: number;
  /**
   * Has a ticket and no conversation behind it: nobody could be texted or nobody wrote back, and a
   * person took it to the phone. Whatever comes of it was not recovered by a text.
   */
  byPhone: number;
  wrongNumber: number;
  optedOut: number;
  /** Value of recovered bookings. The headline number. */
  revenue: number;
  afterHoursRevenue: number;
  /** Quotes still open. Reported beside revenue, never inside it. */
  quotedValue: number;
  averageJob: number;
  medianTextBackSec: number | null;
  p90TextBackSec: number | null;
}

/** Nearest-rank quantile. Null for an empty list. */
export function quantile(values: readonly number[], q: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))] ?? null;
}

const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** The single definition of every headline number. Screens, report, CSV and API all call this. */
export function summarize(calls: readonly ResolvedCall[]): Metrics {
  const missed = calls.filter(isMissed);
  const recovered = missed.filter(isRecovered);
  const booked = recovered.filter(isRecoveredBooking);
  const quoted = recovered.filter((call) => call.job?.status === "quote_sent");
  const afterHours = missed.filter((call) => call.afterHours);
  const textBack = missed.flatMap((call) => (call.textBackSec === null ? [] : [call.textBackSec]));
  const revenue = sum(booked.map((call) => call.value ?? 0));

  return {
    totalCalls: calls.length,
    answered: calls.filter((call) => call.type === "answered").length,
    spam: calls.filter((call) => call.type === "spam").length,
    missed: missed.length,
    missedOnJob: calls.filter((call) => call.type === "missed_on_job").length,
    missedAfterHours: calls.filter((call) => call.type === "missed_after_hours").length,
    voicemail: calls.filter((call) => call.type === "voicemail").length,
    afterHours: afterHours.length,
    afterHoursShare: ratio(afterHours.length, missed.length),
    textedBack: textBack.length,
    conversations: recovered.length,
    recoveryRate: ratio(recovered.length, missed.length),
    booked: booked.length,
    moved: recovered.filter((call) => call.job?.status === "booked" && call.job.rescheduled).length,
    quoted: quoted.length,
    callbacks: recovered.filter((call) => call.job?.status === "needs_callback").length,
    lost: recovered.filter((call) => call.job?.status === "lost").length,
    noReply: missed.filter((call) => call.outcome === "no_reply").length,
    byPhone: missed.filter((call) => call.result === "job" && !call.replied).length,
    wrongNumber: missed.filter((call) => call.outcome === "wrong_number").length,
    optedOut: missed.filter((call) => call.outcome === "opted_out").length,
    revenue,
    afterHoursRevenue: sum(booked.filter((call) => call.afterHours).map((call) => call.value ?? 0)),
    quotedValue: sum(quoted.map((call) => call.value ?? 0)),
    averageJob: ratio(revenue, booked.length),
    medianTextBackSec: quantile(textBack, 0.5),
    p90TextBackSec: quantile(textBack, 0.9),
  };
}
