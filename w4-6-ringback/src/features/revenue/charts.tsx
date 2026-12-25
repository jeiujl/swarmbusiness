import Link from "next/link";
import { ChartPanel } from "@/components/charts/chart-panel";
import { ColumnChart } from "@/components/charts/column-chart";
import { Legend } from "@/components/charts/legend";
import { RankedBars } from "@/components/charts/ranked-bars";
import { SIZE_FILL } from "@/components/charts/scale";
import { SplitBars } from "@/components/charts/split-bars";
import { WeekChart } from "@/components/charts/week-chart";
import { Lamp } from "@/components/ui/lamp";
import { Stat } from "@/components/ui/stat";
import { callsHref } from "@/lib/call-filters";
import { hoursSentence } from "@/lib/counting";
import { count, money, percent, plural } from "@/lib/format";
import { OUTCOME_LAMP } from "@/lib/labels";
import { formatHour, weekdayName } from "@/lib/trends";
import type { RecoveryOutcome } from "@/lib/types";
import { MISSED_TYPES, type RevenueView } from "./view";
import {
  afterHoursWorth,
  binName,
  binTick,
  columnTick,
  HOURS_SERIES,
  missedSentence,
  spanName,
  speedGuides,
  speedSentence,
} from "./words";

const MISSED_CALL = ["missed call", "missed calls"] as const;

interface PanelProps extends RevenueView {
  className?: string;
}

export function OverTimePanel({ metrics, overTime, className }: PanelProps) {
  const { by, spans } = overTime;
  return (
    <ChartPanel
      title={`Missed calls by ${by}`}
      description={missedSentence(metrics)}
      legend={HOURS_SERIES}
      className={className}
      table={{
        caption: `Missed calls by ${by}`,
        columns: [
          { label: by === "day" ? "Day" : "Week" },
          { label: "After hours" },
          { label: "Business hours" },
          { label: "Missed" },
        ],
        rows: spans.map((span) => ({
          id: span.range.from,
          cells: [
            spanName(span.range),
            count(span.afterHours),
            count(span.businessHours),
            count(span.missed),
          ],
          href:
            span.missed > 0 ? callsHref({ period: span.range, types: MISSED_TYPES }) : undefined,
        })),
        total: [
          "Total",
          count(metrics.afterHours),
          count(metrics.missed - metrics.afterHours),
          count(metrics.missed),
        ],
      }}
    >
      <ColumnChart
        unit={MISSED_CALL}
        series={HOURS_SERIES}
        height={216}
        linkLabel="Open these calls"
        columns={spans.map((span, index) => ({
          id: span.range.from,
          title: spanName(span.range, "long"),
          tick: columnTick(overTime, index),
          values: [span.afterHours, span.businessHours],
          href:
            span.missed > 0 ? callsHref({ period: span.range, types: MISSED_TYPES }) : undefined,
        }))}
      />
    </ChartPanel>
  );
}

export function AfterHoursPanel({ days, metrics, split, opening, className }: PanelProps) {
  const { afterHours: closed, businessHours: open } = split;
  const rows = [
    { id: "missed", label: "Missed calls", closed: closed.missed, open: open.missed, say: count },
    { id: "booked", label: "Booked jobs", closed: closed.booked, open: open.booked, say: count },
    {
      id: "revenue",
      label: "Recovered revenue",
      closed: closed.revenue,
      open: open.revenue,
      say: money,
    },
  ];
  return (
    <ChartPanel
      title="After hours"
      description={hoursSentence(opening)}
      className={className}
      table={{
        caption: "After hours against business hours",
        columns: [{ label: "Calls that came in" }, ...HOURS_SERIES],
        rows: rows.map((row) => ({
          id: row.id,
          cells: [row.label, row.say(row.closed), row.say(row.open)],
        })),
      }}
    >
      <Stat
        value={percent(metrics.afterHoursShare)}
        label="of missed calls came after hours"
        detail={afterHoursWorth(split)}
      />
      <Legend items={HOURS_SERIES} className="mt-5 mb-3" />
      <SplitBars
        series={HOURS_SERIES}
        bars={rows.map((row) => ({
          id: row.id,
          label: row.label,
          parts: [
            { value: row.closed, figure: row.say(row.closed) },
            { value: row.open, figure: row.say(row.open) },
          ],
        }))}
      />
      {closed.missed > 0 && (
        <p className="mt-auto pt-5 text-sm">
          <Link
            href={callsHref({ period: { days }, types: MISSED_TYPES, afterHours: true })}
            className="tap-target font-medium text-hivis-700 underline underline-offset-2"
          >
            See the after-hours calls
          </Link>
        </p>
      )}
    </ChartPanel>
  );
}

export function KindsPanel({ days, metrics, kinds, className }: PanelProps) {
  const [top, second] = kinds;
  const logOf = (issueId: string) =>
    callsHref({ period: { days }, issueIds: [issueId], outcomes: ["booked"] });
  return (
    <ChartPanel
      title="Recovered revenue by kind of job"
      description={
        top && second && top.revenue > second.revenue
          ? `${top.label} brought in the most: ${money(top.revenue)} from ${plural(top.jobs, "job")}.`
          : undefined
      }
      className={className}
      empty={
        kinds.length === 0 && {
          title: "No booked jobs yet",
          children: `None of the missed calls from the last ${days} days has turned into a booked job. The first one that does shows up here.`,
        }
      }
      table={{
        caption: "Recovered revenue by kind of job",
        columns: [
          { label: "Kind of job" },
          { label: "Jobs" },
          { label: "Revenue" },
          { label: "Share" },
        ],
        rows: kinds.map((kind) => ({
          id: kind.issueId,
          cells: [kind.label, count(kind.jobs), money(kind.revenue), percent(kind.share)],
          href: logOf(kind.issueId),
        })),
        total: ["Total", count(metrics.booked), money(metrics.revenue), "100%"],
      }}
    >
      <RankedBars
        label="Recovered revenue by kind of job"
        bars={kinds.map((kind) => ({
          id: kind.issueId,
          label: kind.label,
          value: kind.revenue,
          figure: money(kind.revenue),
          detail: plural(kind.jobs, "job"),
          href: logOf(kind.issueId),
          linkLabel: "Open these calls",
        }))}
      />
      {kinds.some((kind) => kind.moved > 0) && (
        <p className="mt-3 text-sm text-muted">
          The call log lists moved visits of the same kind as well.
        </p>
      )}
    </ChartPanel>
  );
}

export function EndingsPanel({ days, metrics, endings, className }: PanelProps) {
  const logOf = (outcome: RecoveryOutcome) =>
    callsHref({ period: { days }, types: MISSED_TYPES, outcomes: [outcome] });
  return (
    <ChartPanel
      title="How every missed call ended"
      description={`${plural(metrics.missed, "call")}, one ending each.`}
      className={className}
      table={{
        caption: "How every missed call ended",
        columns: [{ label: "Ending" }, { label: "Calls" }, { label: "Share" }],
        rows: endings.map((ending) => ({
          id: ending.id,
          cells: [ending.label, count(ending.calls), percent(ending.share)],
          href: logOf(ending.outcome),
        })),
        total: ["Total", count(metrics.missed), "100%"],
      }}
    >
      <RankedBars
        label="How every missed call ended"
        bars={endings.map((ending) => ({
          id: ending.id,
          label: ending.label,
          lead: <Lamp tone={OUTCOME_LAMP[ending.outcome]} />,
          value: ending.calls,
          figure: count(ending.calls),
          href: logOf(ending.outcome),
          linkLabel: "Open these calls",
        }))}
      />
      {metrics.moved > 0 && (
        <p className="mt-3 text-sm text-muted">
          The call log lists moved visits under Booked as well.
        </p>
      )}
    </ChartPanel>
  );
}

export function WeekPanel({ metrics, week, busiest, className }: PanelProps) {
  const hourName = (hour: number) => `${formatHour(hour)} to ${formatHour(hour + 1)}`;
  return (
    <ChartPanel
      title="When calls get missed"
      description={
        busiest &&
        `Busiest from ${formatHour(busiest.from)} to ${formatHour(busiest.to)}, with ${count(busiest.missed)} of the ${count(metrics.missed)}.`
      }
      className={className}
      table={{
        caption: "Missed calls by hour and weekday",
        columns: [
          { label: "Hour" },
          ...week.days.map((day) => ({ label: weekdayName(day.weekday, "short") })),
        ],
        rows: week.hours.map((hour, row) => ({
          id: String(hour),
          cells: [formatHour(hour), ...week.days.map((day) => count(day.cells[row]?.missed ?? 0))],
        })),
      }}
    >
      <WeekChart
        label="Missed calls by hour and weekday"
        unit={MISSED_CALL}
        hours={week.hours.map((hour) => ({ hour, tick: formatHour(hour), name: hourName(hour) }))}
        days={week.days.map((day) => ({
          name: weekdayName(day.weekday),
          tick: weekdayName(day.weekday, "short"),
          open: day.open,
          values: day.cells.map((cell) => cell.missed),
        }))}
      />
    </ChartPanel>
  );
}

export function SpeedPanel({ days, metrics, speed, bins, className }: PanelProps) {
  const { textedBack, missed } = metrics;
  const never = missed - textedBack;
  return (
    <ChartPanel
      title="How fast the first text went out"
      description={
        speed &&
        `${speedSentence(speed)}${never > 0 ? ` ${plural(never, "caller")} could not be texted.` : ""}`
      }
      className={className}
      empty={
        textedBack === 0 && {
          title: "No texts yet",
          children: `None of the callers from the last ${days} days could be texted back.`,
        }
      }
      table={{
        caption: "Seconds from the missed call to the first text",
        columns: [{ label: "Seconds" }, { label: "Texts" }],
        rows: bins.map((bin) => ({
          id: String(bin.from),
          cells: [binName(bin), count(bin.calls)],
        })),
        total: ["Total", count(textedBack)],
      }}
    >
      <ColumnChart
        unit={["text", "texts"]}
        series={[{ label: "Texts", fill: SIZE_FILL }]}
        height={176}
        guides={speed ? speedGuides(speed, bins) : []}
        columns={bins.map((bin, index) => ({
          id: String(bin.from),
          title: `${binName(bin)} ${bin.to === 1 ? "second" : "seconds"}`,
          tick: binTick(bins, index),
          values: [bin.calls],
        }))}
      />
      <p className="pl-7 text-center text-sm text-muted">Seconds from the missed call</p>
    </ChartPanel>
  );
}
