import { count, plural } from "./format";
import { opensOn } from "./hours";
import { OUTCOME_LABEL } from "./labels";
import { isMissed, isRecoveredBooking, quantile, summarize, type Metrics } from "./metrics";
import { daysIn } from "./period";
import { dayOf, parseLocal, weekday } from "./time";
import type {
  DateRange,
  DayKey,
  RecoveryOutcome,
  ResolvedCall,
  TrackStage,
  WeekHours,
} from "./types";

/**
 * Where the headline numbers come from: by day, by hour, by kind of job, by ending. Every breakdown
 * here adds up to a figure in `summarize()`, which stays the only place such a figure is defined.
 */

/* ------------------------------------------------------------------ */
/* The recovery track over a whole period                              */
/* ------------------------------------------------------------------ */

export interface Funnel {
  /** How many missed calls got as far as each lamp. */
  counts: Record<TrackStage, number>;
  /** What became of the ones that did not. */
  notes: Partial<Record<TrackStage, string>>;
}

export function recoveryFunnel(metrics: Metrics): Funnel {
  const { missed, textedBack, conversations, booked } = metrics;
  const replied = missed - metrics.noReply - metrics.byPhone;
  const notWork = replied - conversations;

  const notes: Funnel["notes"] = {};
  if (textedBack < missed) notes.texted = `${count(missed - textedBack)} could not be texted`;
  if (replied < textedBack) notes.replied = `${count(textedBack - replied)} never wrote back`;
  if (notWork > 0) {
    notes.qualified = plural(notWork, "wrong number or opt-out", "wrong numbers or opt-outs");
  }
  if (booked < conversations) {
    notes.resolved = `${count(conversations - booked)} ended another way`;
  }

  return {
    counts: { missed, texted: textedBack, replied, qualified: conversations, resolved: booked },
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Day by day                                                          */
/* ------------------------------------------------------------------ */

export interface MissedSpan {
  /** One day, or one calendar week cut off at the ends of the period. */
  range: DateRange;
  missed: number;
  afterHours: number;
  businessHours: number;
}

export interface MissedOverTime {
  by: "day" | "week";
  spans: MissedSpan[];
}

/** Past this many days a column each would be thinner than the gap beside it. */
const MOST_DAY_COLUMNS = 45;

/**
 * Missed calls for every day of the range, or for every week when the range is long. A day without
 * any is still a day.
 */
export function missedOverTime(calls: readonly ResolvedCall[], range: DateRange): MissedOverTime {
  const days = daysIn(range);
  const by = days.length > MOST_DAY_COLUMNS ? "week" : "day";
  const spans: MissedSpan[] = [];
  const spanOf = new Map<DayKey, MissedSpan>();
  for (const day of days) {
    let span = spans.at(-1);
    if (!span || by === "day" || weekday(day) === WEEK_FROM_MONDAY[0]) {
      span = { range: { from: day, to: day }, missed: 0, afterHours: 0, businessHours: 0 };
      spans.push(span);
    }
    span.range.to = day;
    spanOf.set(day, span);
  }
  for (const call of calls) {
    const span = isMissed(call) ? spanOf.get(dayOf(call.at)) : undefined;
    if (!span) continue;
    span.missed += 1;
    span[call.afterHours ? "afterHours" : "businessHours"] += 1;
  }
  return { by, spans };
}

/* ------------------------------------------------------------------ */
/* After hours against business hours                                  */
/* ------------------------------------------------------------------ */

export interface HoursSplit {
  afterHours: Metrics;
  businessHours: Metrics;
}

/** The same metrics for the calls that came in while the shop was closed, and for the rest. */
export function splitByHours(calls: readonly ResolvedCall[]): HoursSplit {
  return {
    afterHours: summarize(calls.filter((call) => call.afterHours)),
    businessHours: summarize(calls.filter((call) => !call.afterHours)),
  };
}

/* ------------------------------------------------------------------ */
/* Hour by weekday                                                     */
/* ------------------------------------------------------------------ */

/** A dispatcher's week starts on Monday. The numbers are the ones `Date.getDay()` gives. */
export const WEEK_FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0] as const;

const WEEKDAYS = [
  { short: "Sun", long: "Sunday" },
  { short: "Mon", long: "Monday" },
  { short: "Tue", long: "Tuesday" },
  { short: "Wed", long: "Wednesday" },
  { short: "Thu", long: "Thursday" },
  { short: "Fri", long: "Friday" },
  { short: "Sat", long: "Saturday" },
] as const;

export function weekdayName(index: number, length: "short" | "long" = "long"): string {
  return WEEKDAYS[index]?.[length] ?? "";
}

/** "6 PM", "12 AM". 24 is midnight at the end of the day. */
export function formatHour(hour: number): string {
  const wrapped = hour % 24;
  return `${wrapped % 12 || 12} ${wrapped < 12 ? "AM" : "PM"}`;
}

export interface WeekHourCell {
  /** 0 is Sunday. */
  weekday: number;
  /** The hour it starts: 19 is everything from 7:00 to 7:59 PM. */
  hour: number;
  missed: number;
}

export interface WeekGrid {
  /** Clock hours worth drawing, in order. */
  hours: number[];
  /** One list per weekday, Monday first, each with a cell for every hour in `hours`. */
  days: { weekday: number; open: { from: number; to: number } | null; cells: WeekHourCell[] }[];
  /** The fullest cell. Null when nothing was missed. */
  peak: WeekHourCell | null;
}

const hourOf = (call: Pick<ResolvedCall, "at">) => parseLocal(call.at).getHours();

/** "17:30" is 17.5. */
const clockHours = (clock: string) => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);
  return hours + minutes / 60;
};

/**
 * When in the week the phone rings out. The hours run from the first missed call or opening time to
 * the last missed call or closing time, so the night nobody calls takes up no room.
 */
export function missedByWeekHour(calls: readonly ResolvedCall[], week: WeekHours): WeekGrid {
  const missed = calls.filter(isMissed);
  const counts = new Map<string, number>();
  for (const call of missed) {
    const key = `${weekday(dayOf(call.at))}-${hourOf(call)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const open = week.map((day) =>
    opensOn(day) ? { from: clockHours(day.from), to: clockHours(day.to) } : null,
  );
  const starts = [...missed.map(hourOf), ...open.flatMap((day) => (day ? [day.from] : []))];
  const ends = [
    ...missed.map((call) => hourOf(call) + 1),
    ...open.flatMap((day) => (day ? [day.to] : [])),
  ];
  const first = starts.length > 0 ? Math.floor(Math.min(...starts)) : 8;
  const last = ends.length > 0 ? Math.ceil(Math.max(...ends)) : 18;
  const hours = Array.from({ length: last - first }, (_, index) => first + index);

  let peak: WeekHourCell | null = null;
  const days = WEEK_FROM_MONDAY.map((index) => ({
    weekday: index,
    open: open[index] ?? null,
    cells: hours.map((hour) => {
      const cell = { weekday: index, hour, missed: counts.get(`${index}-${hour}`) ?? 0 };
      if (cell.missed > (peak?.missed ?? 0)) peak = cell;
      return cell;
    }),
  }));
  return { hours, days, peak };
}

export interface BusiestTime {
  /** The first hour of the stretch and the hour it ends. */
  from: number;
  to: number;
  missed: number;
  /** Of all missed calls. */
  share: number;
}

/**
 * The `length` clock hours in a row, any weekday, in which most calls were missed. Null while no two
 * calls fall into the same stretch: one call is not a busy time.
 */
export function busiestTime(calls: readonly ResolvedCall[], length = 2): BusiestTime | null {
  const missed = calls.filter(isMissed);
  const perHour = Array.from({ length: 24 }, () => 0);
  for (const call of missed) perHour[hourOf(call)] = (perHour[hourOf(call)] ?? 0) + 1;

  let best = { from: 0, missed: 0 };
  for (let from = 0; from + length <= 24; from += 1) {
    const total = perHour.slice(from, from + length).reduce((sum, value) => sum + value, 0);
    if (total > best.missed) best = { from, missed: total };
  }
  if (best.missed < 2) return null;
  return { ...best, to: best.from + length, share: best.missed / missed.length };
}

/* ------------------------------------------------------------------ */
/* How fast the first text went out                                    */
/* ------------------------------------------------------------------ */

export interface SpeedBin {
  /** Whole seconds, both ends included. A last bin without an end holds everything slower. */
  from: number;
  to: number | null;
  calls: number;
}

const BIN_WIDTHS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const MOST_BINS = 16;

/** Whole seconds from the missed call to the first text. */
export interface TextBackSpeed {
  /** Half of the texts took this long or less. */
  half: number;
  /** Nine in ten did. The same as `slowest` with fewer than ten texts, which have no slowest tenth. */
  most: number;
  slowest: number;
}

/** Null when nobody was texted back. */
export function textBackSpeed(calls: readonly ResolvedCall[]): TextBackSpeed | null {
  const { medianTextBackSec: half, p90TextBackSec: most } = summarize(calls);
  if (half === null || most === null) return null;
  return { half, most, slowest: Math.max(...textBackSeconds(calls)) };
}

const textBackSeconds = (calls: readonly ResolvedCall[]) =>
  calls.flatMap((call) => (isMissed(call) && call.textBackSec !== null ? [call.textBackSec] : []));

/**
 * Bins of equal width up to a little past the slowest tenth, then one for the stragglers. Without it a
 * single text that took a minute would squeeze everything else into the first two bars.
 */
export function textBackBins(calls: readonly ResolvedCall[]): SpeedBin[] {
  const seconds = textBackSeconds(calls).map(Math.floor);
  if (seconds.length === 0) return [];
  const slowTenth = quantile(seconds, 0.9) ?? 0;
  const fastest = Math.min(...seconds);
  const slowest = Math.max(...seconds);

  const options = BIN_WIDTHS.map((width) => {
    const start = Math.floor(fastest / width) * width;
    // The stragglers start on a round number: 20 s, not 17 s.
    const tail = Math.ceil((slowTenth + 2 * width) / (10 * width)) * 10 * width;
    return { width, start, tail };
  });
  const fits = options.find(({ width, start, tail }) => (tail - start) / width <= MOST_BINS);
  const { width, start, tail } = fits ?? options[options.length - 1]!;

  const between = (from: number, to: number) =>
    seconds.filter((value) => value >= from && value <= to).length;
  const bins: SpeedBin[] = [];
  for (let from = start; from <= Math.min(slowest, tail - 1); from += width) {
    const to = from + width - 1;
    bins.push({ from, to, calls: between(from, to) });
  }
  if (slowest >= tail) bins.push({ from: tail, to: null, calls: between(tail, Infinity) });
  return bins;
}

/**
 * Where a number of whole seconds ends, counted in bins from the left. "Within 8 seconds" holds all of
 * the eighth second, so in bins of one second it is the far edge of that bin.
 */
export function placeInBins(bins: readonly SpeedBin[], seconds: number): number {
  const index = bins.findIndex(({ to }) => to === null || Math.floor(seconds) <= to);
  const bin = bins[index];
  if (!bin) return bins.length;
  if (bin.to === null) return index + 0.5;
  const into = (Math.floor(seconds) + 1 - bin.from) / (bin.to + 1 - bin.from);
  return index + Math.max(0, into);
}

/* ------------------------------------------------------------------ */
/* What the recovered jobs were                                        */
/* ------------------------------------------------------------------ */

export interface JobKind {
  issueId: string;
  label: string;
  jobs: number;
  revenue: number;
  /** Of all recovered revenue. */
  share: number;
  /** Visits of this kind that were only moved. They earn nothing here but share a status with the rest. */
  moved: number;
}

/** Recovered revenue by kind of job, largest first. */
export function revenueByKind(calls: readonly ResolvedCall[]): JobKind[] {
  const { revenue } = summarize(calls);
  const kinds = new Map<string, JobKind>();
  for (const call of calls) {
    if (!call.job || !isRecoveredBooking(call)) continue;
    const { issueId, issueLabel: label, value } = call.job;
    const kind = kinds.get(issueId) ?? {
      issueId,
      label,
      jobs: 0,
      revenue: 0,
      share: 0,
      moved: 0,
    };
    kind.jobs += 1;
    kind.revenue += value;
    kinds.set(issueId, kind);
  }
  for (const call of calls) {
    const kind = call.job?.rescheduled && call.outcome === "booked" && kinds.get(call.job.issueId);
    if (kind) kind.moved += 1;
  }
  return [...kinds.values()]
    .map((kind) => ({ ...kind, share: revenue === 0 ? 0 : kind.revenue / revenue }))
    .sort((a, b) => b.revenue - a.revenue || b.jobs - a.jobs || a.label.localeCompare(b.label));
}

/* ------------------------------------------------------------------ */
/* How every missed call ended                                         */
/* ------------------------------------------------------------------ */

export interface Ending {
  id: RecoveryOutcome | "moved" | "by_phone";
  /** The outcome it is filed under in the call log. */
  outcome: RecoveryOutcome;
  label: string;
  calls: number;
  /** Of all missed calls. */
  share: number;
}

/** Best ending first. Together they are every missed call. Endings nobody had are left out. */
export function missedCallEndings(metrics: Metrics): Ending[] {
  const endings: [Ending["id"], RecoveryOutcome, string, number][] = [
    ["booked", "booked", OUTCOME_LABEL.booked, metrics.booked],
    ["moved", "booked", "Moved a visit", metrics.moved],
    ["quote_sent", "quote_sent", OUTCOME_LABEL.quote_sent, metrics.quoted],
    ["needs_callback", "needs_callback", OUTCOME_LABEL.needs_callback, metrics.callbacks],
    ["lost", "lost", OUTCOME_LABEL.lost, metrics.lost],
    ["by_phone", "needs_callback", "Left to the phone", metrics.byPhone],
    ["no_reply", "no_reply", OUTCOME_LABEL.no_reply, metrics.noReply],
    ["wrong_number", "wrong_number", OUTCOME_LABEL.wrong_number, metrics.wrongNumber],
    ["opted_out", "opted_out", OUTCOME_LABEL.opted_out, metrics.optedOut],
  ];
  return endings
    .filter(([id, , , calls]) => calls > 0 || (id === "booked" && metrics.missed > 0))
    .map(([id, outcome, label, calls]) => ({
      id,
      outcome,
      label,
      calls,
      share: metrics.missed === 0 ? 0 : calls / metrics.missed,
    }));
}
