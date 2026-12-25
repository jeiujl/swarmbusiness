import type { Guide } from "@/components/charts/column-drawing";
import type { LegendItem } from "@/components/charts/legend";
import { count, money, plural } from "@/lib/format";
import type { Metrics } from "@/lib/metrics";
import { formatRange } from "@/lib/period";
import { formatDay, formatDayLong, parseLocal, weekday } from "@/lib/time";
import {
  placeInBins,
  type HoursSplit,
  type MissedOverTime,
  type SpeedBin,
  type TextBackSpeed,
} from "@/lib/trends";
import type { DateRange, DayKey } from "@/lib/types";

/** Orange is always after hours and blue always business hours, in this order. */
export const HOURS_SERIES: readonly [LegendItem, LegendItem] = [
  { label: "After hours", fill: "var(--color-series-after)" },
  { label: "Business hours", fill: "var(--color-series-open)" },
];

/** "67 calls, 41 of them after hours." */
export function missedSentence({ missed, afterHours }: Metrics): string {
  const calls = plural(missed, "call");
  if (missed === 1)
    return `${calls}, ${afterHours === 1 ? "after hours" : "during business hours"}.`;
  const some = afterHours === missed ? "all" : count(afterHours);
  return `${calls}, ${afterHours === 0 ? "none" : some} of them after hours.`;
}

/** "Fri Dec 25", or "Friday, December 25" where there is room to say it. */
export function spanName(range: DateRange, length: "short" | "long" = "short"): string {
  if (range.from !== range.to) return formatRange(range);
  return length === "long" ? formatDayLong(range.from) : formatDay(range.from);
}

const MONDAY = 1;
/** As many days as fit with a name under each. */
const NAMED_DAYS = 10;

/**
 * What to print under a column: every day of a week, the Mondays of a month, about five weeks of a
 * quarter.
 */
export function columnTick({ by, spans }: MissedOverTime, index: number): string | undefined {
  const day = spans[index]?.range.from;
  if (!day) return undefined;
  if (by === "week") return index % Math.ceil(spans.length / 5) === 0 ? monthDay(day) : undefined;
  if (spans.length <= NAMED_DAYS) {
    return `${formatDay(day).slice(0, 3)} ${parseLocal(day).getDate()}`;
  }
  return weekday(day) === MONDAY ? monthDay(day) : undefined;
}

/** "Dec 25" */
const monthDay = (day: DayKey) => formatDay(day).slice(4);

/** "7", "5 to 9", "20 or more". */
export function binName({ from, to }: SpeedBin): string {
  if (to === null) return `${from} or more`;
  return from === to ? String(from) : `${from} to ${to}`;
}

/** The narrowest plot, on a small phone, and about how wide a digit is in it. Both in pixels. */
const NARROW_PLOT = 290;
const DIGIT = 8;

/** The same for under a bar, on as many of them as fit side by side. The last one always has it. */
export function binTick(bins: readonly SpeedBin[], index: number): string | undefined {
  const names = bins.map(({ from, to }) => {
    if (to === null) return `${from}+`;
    return from === to ? String(from) : `${from}-${to}`;
  });
  const widest = Math.max(...names.map((name) => name.length + 1)) * DIGIT;
  const every = Math.ceil((bins.length * widest) / NARROW_PLOT);
  return (bins.length - 1 - index) % every === 0 ? names[index] : undefined;
}

/** With only a few texts two of these are the same number, which is then said once. */
export function speedSentence({ half, most, slowest }: TextBackSpeed): string {
  const seconds = (value: number) => plural(value, "second");
  if (half === slowest) return `All within ${seconds(slowest)}.`;
  if (most === slowest) return `Half within ${seconds(half)}, all within ${count(slowest)}.`;
  const tail = `the slowest after ${count(slowest)}`;
  if (half === most) return `9 in 10 within ${seconds(most)}, ${tail}.`;
  return `Half within ${seconds(half)}, 9 in 10 within ${count(most)}, ${tail}.`;
}

/** The same as lines across the bars, without one that would have every bar on the same side. */
export function speedGuides({ half, most, slowest }: TextBackSpeed, bins: readonly SpeedBin[]) {
  const guides: Guide[] = [];
  if (half < most)
    guides.push({ at: placeInBins(bins, half), words: `Half within ${count(half)} s` });
  if (most < slowest) {
    guides.push({ at: placeInBins(bins, most), words: `9 in 10 within ${count(most)} s` });
  }
  return guides;
}

/** What the after-hours calls came to, in one sentence. */
export function afterHoursWorth({ afterHours: closed, businessHours: open }: HoursSplit): string {
  if (closed.missed === 0) return "Every missed call came in while the shop was open.";
  if (closed.booked === 0) return "None of them has turned into a booked job yet.";
  const whole = closed.revenue + open.revenue;
  const part = closed.revenue === whole ? "all" : money(closed.revenue);
  return `They brought back ${part} of the ${money(whole)}.`;
}
