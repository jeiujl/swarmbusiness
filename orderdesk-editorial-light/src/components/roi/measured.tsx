"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { BarChart, ChartFrame, ColumnChart, LineChart, type Position } from "@/components/charts";
import { EmptyState, NumberInput, Segmented } from "@/components/ui";
import { duration, longDate, money, moneyWhole, plural, shortDate } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { RoiInputs } from "@/lib/roi";
import { SOURCE_LABEL } from "@/lib/roi-sources";
import { byRep, byWeek, measureDesk, type DeskMeasure, type Group } from "@/lib/roi-measure";
import { answerTo } from "@/lib/sent";
import { useDesk, useQuotes } from "@/lib/store";
import type { Quote } from "@/lib/types";
import { setHoursToday, type Roi } from "./roi-state";
import { FigureRow, SCROLL_ROW, Section, SPLIT } from "./section";

const everyMinute = (tick: () => void) => {
  const timer = window.setInterval(tick, 20_000);
  return () => window.clearInterval(timer);
};
/** The clock on the wall in whole minutes, so "2 minutes ago" stays true while the page is open. */
const useMinute = () => useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / 60_000), () => 0);

const ago = (iso: string, minute: number) => {
  const minutes = Math.max(0, minute - Math.floor(Date.parse(iso) / 60_000));
  if (minutes === 0) return "just now";
  if (minutes < 90) return `${plural(minutes, "minute")} ago`;
  if (minutes < 36 * 60) return `${plural(Math.round(minutes / 60), "hour")} ago`;
  return `on ${shortDate(iso)}`;
};

/** "14 min", "3.2 hours": minutes as people say them. */
const span = (minutes: number) =>
  minutes < 100 ? `${Math.round(minutes)} min` : `${Number((minutes / 60).toFixed(1))} hours`;

/** Proof that the figures are live: the newest quote approved here, minutes ago. */
function JustApproved({ quotes }: { quotes: Quote[] }) {
  const minute = useMinute();
  const latest = quotes[0];
  if (!latest) return null;
  const { recovered } = latest.totals;
  const answer = answerTo(latest);
  const approved = Math.max(0, (Date.parse(latest.createdAt) - Date.parse(latest.receivedAt)) / 60_000);
  return (
    <p role="status" className="mb-6 rounded-panel border border-good-line bg-good-wash px-4 py-3 text-body text-pretty">
      <span className="font-medium">
        Counted in: {plural(quotes.length, "quote")} approved in this browser, the latest {ago(latest.createdAt, minute)}.
      </span>{" "}
      <Link href={`/quotes/${latest.id}`} className="font-medium text-carbon hover:underline">
        {latest.id}
      </Link>{" "}
      for {latest.customer.name}: {plural(latest.lines.length, "line")} in {duration(latest.approval.seconds)},{" "}
      {answer?.isTimed ? `sent ${span(answer.minutes)}` : `approved ${span(approved)}`} after it arrived
      {recovered > 0 ? `, with ${money(recovered)} of margin held` : ""}.
    </p>
  );
}

/** The report with the lines behind a figure, over the same quotes as this section. */
const Behind = ({ report, children }: { report: "margin" | "short"; children: string }) => (
  <Link
    href={`/reports?report=${report}&period=all`}
    className="inline-block font-medium text-carbon touch:-my-2 touch:py-2 hover:underline"
  >
    {children}
  </Link>
);

/** What the time was measured on: only quotes the customer has got. */
function timedOver({ quotes, answered, untimed }: DeskMeasure): string {
  if (answered === 0) return `${plural(quotes, "quote")} approved. The time runs to the moment a quote is sent.`;
  const which = answered === 1 ? "The one quote that was sent." : `The middle one of ${plural(answered, "quote")} sent: half went out faster.`;
  if (untimed === 0) return which;
  return `${which} For ${untimed === 1 ? "one" : untimed} of them nobody wrote down when, so it runs to the approval.`;
}

function Figures({ desk, roi }: { desk: DeskMeasure; roi: Pick<Roi, "hoursToday" | "inputs"> }) {
  const { held, exceptions, standIns } = desk;
  const byHand = roi.inputs.linesPerRequest * roi.inputs.minutesPerLine;
  const times = desk.turnaround === null ? 0 : (roi.hoursToday * 60) / Math.max(1, desk.turnaround);
  return (
    <dl className="border-b border-line">
      <FigureRow label="From request to quote" value={desk.turnaround === null ? "None sent" : span(desk.turnaround)}>
        <span className="block">{timedOver(desk)}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <label htmlFor="roi-hours-today">Today a quote takes you</label>
          <span className="w-24">
            <NumberInput
              id="roi-hours-today"
              value={roi.hoursToday}
              onChange={(hours) => hours != null && setHoursToday(hours)}
              min={0}
              max={400}
              step={0.5}
              decimals={1}
              after="h"
              style={{ textAlign: "right" }}
            />
          </span>
          {times >= 1.5 ? <span>That is {Math.round(times)} times as long.</span> : null}
        </span>
        <span className="mt-1.5 block text-ink-3">Our guess until you change it. It is not in the money above.</span>
      </FigureRow>
      <FigureRow label="A person's time on a request" value={duration(desk.secondsAverage)}>
        The average. Half took under {duration(desk.secondsMiddle)}. By hand, on your numbers, it is{" "}
        {span(byHand)}.
      </FigureRow>
      <FigureRow label="Margin held" value={moneyWhole(held.value)}>
        {held.lines === 0 ? (
          "No line came in under the floor."
        ) : (
          <>
            {`${moneyWhole(held.requested.value)} against a price the customer named, ${moneyWhole(held.lastPaid.value)} against what they paid last time. Only the ${moneyWhole(held.onWon.value)} on quotes you have won is money so far. `}
            <Behind report="margin">See every line</Behind>
          </>
        )}
      </FigureRow>
      <FigureRow label="Let through under the floor" value={plural(exceptions.lines, "line")}>
        {exceptions.lines === 0
          ? "No manager has approved one."
          : `Each approved by a manager, with a reason${exceptions.value >= 1 ? `. Together they gave up ${moneyWhole(exceptions.value)}` : ""}.`}
      </FigureRow>
      <FigureRow label="Short items replaced from stock" value={plural(standIns.lines, "line")}>
        {standIns.lines === 0 ? (
          "Nothing asked for has been short."
        ) : (
          <>
            {`${moneyWhole(standIns.value)} that stayed on the quote. Not counted in the year above. `}
            <Behind report="short">See which</Behind>
          </>
        )}
      </FigureRow>
    </dl>
  );
}

type Metric = "turnaround" | "time" | "held";
/** of gives null where there is nothing to measure. */
const METRICS: Record<Metric, { label: string; note: string; of: (m: DeskMeasure) => number | null; format: (v: number) => string }> = {
  turnaround: {
    label: "Request to quote",
    note: "The middle quote of those sent.",
    of: (m) => m.turnaround,
    format: span,
  },
  time: {
    label: "Time per request",
    note: "The average time a person spent.",
    of: (m) => m.secondsAverage / 60,
    format: (v) => `${Number(v.toFixed(1))} min`,
  },
  held: {
    label: "Margin held",
    note: "On quotes approved in that time, won or not.",
    of: (m) => m.held.value,
    format: moneyWhole,
  },
};
const METRIC_IDS = Object.keys(METRICS) as Metric[];

function Trend({ quotes, now }: { quotes: Quote[]; now: Date }) {
  const [metric, setMetric] = useState<Metric>("turnaround");
  const [by, setBy] = useState<"week" | "rep">("week");
  const weeks = useMemo(() => byWeek(quotes, now, (monday) => shortDate(monday)), [quotes, now]);
  const reps = useMemo(() => byRep(quotes), [quotes]);
  const { label, note, of, format } = METRICS[metric];

  const groups: Group[] = by === "week" ? weeks : reps;
  const x: Position[] = weeks.map(({ id, label: monday }) => ({
    short: monday,
    long: `Week of ${longDate(new Date(Number(id)))}`,
  }));
  const chart = `${label} by ${by}`;
  const values = weeks.map(({ measure }) => (measure ? of(measure) : null));
  // Past two hours the axis counts in hours, so that its lines fall on round ones.
  const inHours = metric === "turnaround" && Math.max(0, ...values.map((value) => value ?? 0)) > 120;
  const scale = inHours ? 60 : 1;
  const count = (group: Group) => plural(group.measure?.quotes ?? 0, "quote");

  return (
    <div className="min-w-0">
      <div className="mb-5 flex flex-wrap gap-3">
        <div className={SCROLL_ROW}>
          <Segmented
            label="Measure"
            value={metric}
            options={METRIC_IDS.map((id) => ({ value: id, label: METRICS[id].label }))}
            onChange={setMetric}
          />
        </div>
        <Segmented
          label="Group by"
          value={by}
          options={[
            { value: "week", label: "By week" },
            { value: "rep", label: "By rep" },
          ]}
          onChange={setBy}
        />
      </div>
      <ChartFrame
        title={chart}
        note={by === "week" && metric === "held" ? `${note} This week, in grey, is not over.` : note}
        table={{
          head: [by === "week" ? "Week of" : "Rep", "Quotes", ...METRIC_IDS.map((id) => METRICS[id].label)],
          rows: groups.map(({ label: name, measure }) => [
            name,
            String(measure?.quotes ?? 0),
            ...METRIC_IDS.map((id) => {
              const value = measure && METRICS[id].of(measure);
              return value == null ? "None" : METRICS[id].format(value);
            }),
          ]),
        }}
      >
        {by === "rep" ? (
          <BarChart
            label={chart}
            format={format}
            bars={reps.flatMap((group) => {
              const value = of(group.measure!);
              const over = metric === "turnaround" ? plural(group.measure!.answered, "quote") : count(group);
              return value === null ? [] : { id: group.id, label: group.label, value, note: `on ${over}` };
            })}
          />
        ) : metric === "held" ? (
          <ColumnChart
            label={chart}
            name="held"
            x={x}
            values={values.map((value) => value ?? 0)}
            format={format}
            height={236}
            quiet={(at) => at === weeks.length - 1}
            details={(at) => [{ name: "", value: count(weeks[at]), tone: "quiet" }]}
          />
        ) : (
          <LineChart
            label={chart}
            x={x}
            series={[
              {
                name: metric === "time" ? "on average" : "for the middle quote",
                values: values.map((value) => (value == null ? null : value / scale)),
              },
            ]}
            format={(value) => format(value * scale)}
            tick={(value) => (inHours ? `${value} h` : `${value} min`)}
            height={236}
          />
        )}
      </ChartFrame>
    </div>
  );
}

/** What the quotes on file say, including the one approved a minute ago. */
export function Measured({ roi }: { roi: Roi & { inputs: RoiInputs } }) {
  const quotes = useQuotes();
  const here = useDesk((s) => s.quotes);
  const desk = useMemo(() => measureDesk(quotes), [quotes]);
  const now = useNow();
  // Made-up quotes are among them as long as there are more than were filed here.
  const sample = !now || quotes.length > here.length;
  const title = SOURCE_LABEL[sample ? "sample" : "measured"];
  if (!now) return <Section title={title}>{<div className="h-96" />}</Section>;
  if (!desk) {
    return (
      <Section title={title}>
        <EmptyState title="No quotes to measure yet" className="px-0 py-2">
          Approve a quote and its turnaround, the time it took and any margin held appear here at once.
        </EmptyState>
      </Section>
    );
  }
  const oldest = quotes[quotes.length - 1];
  return (
    <Section
      title={title}
      lead={`${
        sample
          ? `${plural(desk.quotes, "quote")} of a made-up company, approved since ${longDate(oldest.createdAt)}. This is what gets measured. On your desk the quotes would be yours.`
          : `${plural(desk.quotes, "quote")} approved since ${longDate(oldest.createdAt)}.`
      } The calculator counts whole days, so today's quotes reach it tomorrow.`}
    >
      <JustApproved quotes={here} />
      <div className={SPLIT}>
        <Figures desk={desk} roi={roi} />
        <Trend quotes={quotes} now={now} />
      </div>
    </Section>
  );
}
