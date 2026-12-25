import { COUNTING_RULES, describeHours, type CountingRule } from "./counting";
import { exportFileName } from "./csv";
import { count, money, percent, plural } from "./format";
import { callsInRange, isRecovered, isRecoveredBooking, summarize, type Metrics } from "./metrics";
import { formatRange } from "./period";
import { dayOf, daysBetween, formatDate, formatDay } from "./time";
import {
  busiestTime,
  formatHour,
  missedOverTime,
  recoveryFunnel,
  splitByHours,
  textBackSpeed,
  type Funnel,
  type MissedOverTime,
  type TextBackSpeed,
} from "./trends";
import type { DateRange, DayKey, OpeningTimes, ResolvedCall, ResolvedJob, Shop } from "./types";

/**
 * The Recovered Revenue Report, worked out and worded. Whatever draws it, on screen, on paper or as a
 * file, only decides where things go.
 */
export interface Report {
  title: string;
  shop: { name: string; shortName: string; place: string };
  period: { range: DateRange; days: number; label: string };
  preparedOn: string;
  /** What the month came to, in one sentence. */
  headline: string;
  metrics: Metrics;
  figures: ReportFigure[];
  funnel: Funnel;
  missedOverTime: MissedOverTime;
  /** Two or three things worth knowing about this shop. Empty when nothing was missed. */
  findings: string[];
  /** Every recovered job, oldest first. The values add up to `total`. */
  jobs: ReportJob[];
  jobsSummary: string;
  total: number;
  totalLabel: string;
  /** Recovered, but not won yet. Quotes first, then callbacks, oldest first. */
  open: OpenJob[];
  openSummary: string;
  counting: { rules: readonly CountingRule[]; notes: string[] };
  /** Goes at the foot of every page. */
  foot: string;
  /** What to call the file, without an ending. */
  fileName: string;
}

export interface ReportFigure {
  id: "revenue" | "average" | "after-hours" | "speed" | "quotes";
  value: string;
  label: string;
  detail: string;
}

export interface ReportJob {
  /** Job number. */
  id: string;
  /** The day of the missed call. */
  day: DayKey;
  date: string;
  customer: string;
  area: string;
  kind: string;
  tech: string;
  value: number;
}

export interface OpenJob extends ReportJob {
  status: "quote_sent" | "needs_callback";
}

export interface ReportInput {
  shop: Shop;
  /** The hours and holidays "after hours" is measured against. */
  opening: OpeningTimes;
  /** The shop's calls. Those outside `range` are left out. */
  calls: readonly ResolvedCall[];
  range: DateRange;
  preparedOn: DayKey;
}

export const REPORT_TITLE = "Recovered Revenue Report";

export function buildReport({ shop, opening, calls, range, preparedOn }: ReportInput): Report {
  const inRange = callsInRange(calls, range).sort((a, b) => a.at.localeCompare(b.at));
  const metrics = summarize(inRange);
  const recovered = inRange.filter(isRecovered);
  const jobs = recovered.filter(isRecoveredBooking).flatMap(jobRow);
  const quotes = recovered.filter((call) => call.job?.status === "quote_sent").flatMap(jobRow);
  const callbacks = recovered
    .filter((call) => call.job?.status === "needs_callback")
    .flatMap(jobRow);

  return {
    title: REPORT_TITLE,
    shop: { name: shop.name, shortName: shop.shortName, place: `${shop.city}, ${shop.region}` },
    period: { range, days: daysBetween(range.from, range.to) + 1, label: formatRange(range) },
    preparedOn: formatDate(preparedOn),
    headline: headline(shop.shortName, metrics),
    metrics,
    figures: figures(metrics, textBackSpeed(inRange)),
    funnel: recoveryFunnel(metrics),
    missedOverTime: missedOverTime(inRange, range),
    findings: findings(inRange, metrics),
    jobs,
    jobsSummary:
      jobs.length > 0
        ? "Every missed call that became a booked job, by the day of the call."
        : "No missed call became a booked job in this period.",
    total: metrics.revenue,
    totalLabel: `${plural(jobs.length, "recovered job")} in all`,
    open: [
      ...quotes.map((job) => ({ ...job, status: "quote_sent" as const })),
      ...callbacks.map((job) => ({ ...job, status: "needs_callback" as const })),
    ],
    openSummary: openSummary(metrics),
    counting: {
      rules: COUNTING_RULES,
      notes: [
        `Business hours used for this report: ${describeHours(opening)}.`,
        ...(metrics.moved > 0
          ? [
              `${metrics.moved === 1 ? "One existing visit was" : `${count(metrics.moved)} existing visits were`} moved by text. ${metrics.moved === 1 ? "It is" : "They are"} not in the total.`,
            ]
          : []),
      ],
    },
    foot: "Demo data for a fictional shop. Job values are estimates and the conversations are simulated.",
    fileName: exportFileName(shop, "recovered-revenue-report", range, "").replace(/\.$/, ""),
  };
}

function jobRow(call: ResolvedCall): ReportJob[] {
  const job: ResolvedJob | null = call.job;
  if (!job) return [];
  const day = dayOf(call.at);
  return [
    {
      id: job.id,
      day,
      date: formatDay(day),
      customer: job.customer,
      area: job.area,
      kind: job.issueLabel,
      tech: job.techName ?? "Not assigned",
      value: job.value,
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Wording                                                             */
/* ------------------------------------------------------------------ */

function headline(shop: string, { missed, booked, revenue }: Metrics): string {
  if (missed === 0) return `${shop} did not miss a call in this period.`;
  const calls = missed === 1 ? "The one call" : `${count(booked)} of the ${count(missed)} calls`;
  if (booked === 0) {
    return missed === 1
      ? `The one call ${shop} missed has not turned into a booked job yet.`
      : `None of the ${count(missed)} calls ${shop} missed has turned into a booked job yet.`;
  }
  const became = booked === 1 ? "became a booked job" : "became booked jobs";
  return `${calls} ${shop} missed ${became}, worth an estimated ${money(revenue)}.`;
}

function speedFigure(speed: TextBackSpeed | null): ReportFigure {
  const figure = { id: "speed", label: "to the first text, for half of callers" } as const;
  if (!speed) return { ...figure, value: "No texts", detail: "" };
  const { half, most, slowest } = speed;
  const rest = most < slowest ? "9 in 10" : "All";
  return { ...figure, value: `${count(half)} s`, detail: `${rest} within ${count(most)} s` };
}

/** With only a few texts there is no slowest tenth, and with one there is not even a faster half. */
function speedFinding({ half, most, slowest }: TextBackSpeed): string {
  const within = (seconds: number) => `within ${plural(seconds, "second")}`;
  if (half === slowest) return `Every first text went out ${within(half)} of the missed call.`;
  if (half === most) return `9 in 10 first texts went out ${within(most)} of the missed call.`;
  const rest = most < slowest ? "9 in 10" : "all of them";
  return `Half of the first texts went out ${within(half)} of the missed call, and ${rest} ${within(most)}.`;
}

function figures(metrics: Metrics, speed: TextBackSpeed | null): ReportFigure[] {
  return [
    {
      id: "revenue",
      value: money(metrics.revenue),
      label: "recovered revenue",
      detail: "Demo estimate",
    },
    {
      id: "average",
      value: metrics.booked > 0 ? money(metrics.averageJob) : "None yet",
      label: metrics.booked > 0 ? "average job" : "booked jobs",
      detail: metrics.booked > 0 ? plural(metrics.booked, "booked job") : "",
    },
    {
      id: "after-hours",
      value: percent(metrics.afterHoursShare),
      label: "of missed calls came after hours",
      detail: `${count(metrics.afterHours)} of ${count(metrics.missed)}`,
    },
    speedFigure(speed),
    {
      id: "quotes",
      value: money(metrics.quotedValue),
      label: "in open quotes",
      detail:
        metrics.quoted > 0 ? `${plural(metrics.quoted, "quote")}, not in the total` : "None now",
    },
  ];
}

function findings(calls: readonly ResolvedCall[], metrics: Metrics): string[] {
  if (metrics.missed === 0) return [];
  const lines: string[] = [];
  const busiest = busiestTime(calls);
  if (busiest) {
    lines.push(
      `${formatHour(busiest.from)} to ${formatHour(busiest.to)} was the busiest time for missed calls, with ${count(busiest.missed)} of the ${count(metrics.missed)}.`,
    );
  }
  lines.push(afterHoursFinding(metrics, splitByHours(calls).afterHours.booked));
  const speed = textBackSpeed(calls);
  if (speed) lines.push(speedFinding(speed));
  return lines;
}

/** What came of the calls the shop was closed for. `booked` counts the jobs from just those. */
function afterHoursFinding(metrics: Metrics, booked: number): string {
  const { missed, afterHours, afterHoursRevenue, revenue } = metrics;
  if (afterHours === 0) {
    return `${missed === 1 ? "The missed call" : "Every missed call"} came in while the shop was open.`;
  }
  const some =
    afterHours === missed ? `all ${count(missed)}` : `${count(afterHours)} of the ${count(missed)}`;
  const closed =
    missed === 1
      ? "The shop was closed when the call came in."
      : `The shop was closed for ${some} missed calls.`;
  const one = afterHours === 1;
  if (booked === 0) {
    return `${closed} ${one ? "It has not" : "None of those has"} turned into a booked job yet.`;
  }
  const jobs = booked === 1 ? "one job" : plural(booked, "job");
  return `${closed} The ${jobs} booked from ${one ? "it" : "them"} brought back ${money(afterHoursRevenue)}${share(afterHoursRevenue, revenue)}.`;
}

const share = (part: number, whole: number) =>
  whole === 0
    ? ""
    : part === whole
      ? ", all of the total"
      : `, ${percent(part / whole)} of the total`;

function openSummary({ quoted, quotedValue, callbacks }: Metrics): string {
  const parts = [
    quoted > 0 ? `${plural(quoted, "quote")} worth ${money(quotedValue)}` : "",
    callbacks > 0 ? plural(callbacks, "callback") : "",
  ].filter(Boolean);
  if (parts.length === 0) return "Nothing is waiting on a quote or a callback.";
  return `${parts.join(" and ")}. None of this is in the total.`;
}
