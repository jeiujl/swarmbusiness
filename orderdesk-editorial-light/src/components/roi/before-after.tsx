import type { ReactNode } from "react";
import { ChartFrame, ColumnChart, LineChart, type Position } from "@/components/charts";
import { Badge } from "@/components/ui";
import { FIRST_WEEK, HISTORY, HISTORY_AFTER, HISTORY_BEFORE } from "@/data/history";
import { count } from "@/lib/format";
import { inside } from "@/lib/roi-fields";
import { Section } from "./section";

const WEEKS: Position[] = HISTORY.map(({ week, note }) => ({
  short: String(week),
  long: note ? `Week ${week}: ${inside(note)}` : `Week ${week}`,
}));
const STARTS = { at: FIRST_WEEK - 1, label: "OrderDesk starts" };
const HEIGHT = 168;
/** Beside the table once each of the four charts can be wide enough to read. Under it until then. */
const LAYOUT = "grid items-start gap-x-14 gap-y-10 @4xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";

const hours = (value: number) => `${Number(value.toFixed(1))} h`;
const points = (value: number) => `${value.toFixed(1)}%`;

function Small({ title, children }: { title: string; children: ReactNode }) {
  return (
    <figure className="min-w-0">
      <figcaption className="pb-2 text-small text-ink-2">{title}</figcaption>
      {children}
    </figure>
  );
}

const ROWS: [label: string, before: string, after: string][] = [
  ["Requests a week", count(HISTORY_BEFORE.requests / 4), count(HISTORY_AFTER.requests / 4)],
  ["Request to quote", hours(HISTORY_BEFORE.turnaround), hours(HISTORY_AFTER.turnaround)],
  [
    "Time per request",
    `${HISTORY_BEFORE.minutesPerRequest.toFixed(1)} min`,
    `${HISTORY_AFTER.minutesPerRequest.toFixed(1)} min`,
  ],
  ["Margin on short-priced lines", points(HISTORY_BEFORE.shortLineMargin), points(HISTORY_AFTER.shortLineMargin)],
];

/** What the change looks like week by week, on a made-up company that is not tidied up. */
export function BeforeAfter() {
  return (
    <Section
      title="Before and after"
      badge={<Badge>Sample data</Badge>}
      lead="An illustration, not a customer story: Pecatonica Supply is made up and so are these twelve weeks. The first week on the desk is slower, a busy week still hurts, and requests do not rise because of software."
    >
      <div className={LAYOUT}>
        <div className="min-w-0">
          <table className="w-full border-collapse text-body">
            <caption className="sr-only">Four weeks before OrderDesk and the last four weeks with it</caption>
            <thead>
              <tr className="text-small text-ink-2">
                <th scope="col" className="py-2 text-left font-normal">
                  <span className="sr-only">Measure</span>
                </th>
                <th scope="col" className="py-2 pl-4 text-right font-normal whitespace-nowrap">
                  Weeks 1 to 4
                </th>
                <th scope="col" className="py-2 pl-4 text-right font-normal whitespace-nowrap">
                  Weeks 9 to 12
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, before, after]) => (
                <tr key={label} className="border-t border-line last:border-b">
                  <th scope="row" className="py-3 text-left font-medium">
                    {label}
                  </th>
                  <td className="py-3 pl-4 text-right text-ink-2">{before}</td>
                  <td className="py-3 pl-4 text-right font-medium">{after}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="pt-3 text-small text-pretty text-ink-2">
            Averages of the weeks. Request to quote is the middle quote of each. Time counts every quote,
            including those still typed by hand. Short-priced lines are the ones where the customer asked for, or
            last paid, a price under the floor.
          </p>
        </div>
        <ChartFrame
          title="Twelve weeks, week by week"
          note="Point at a week, or move through them with the arrow keys, to see what else happened."
          table={{
            head: ["Week", "Requests", "Request to quote", "Hours quoting", "Margin on short-priced lines"],
            rows: HISTORY.map((w, i) => [
              WEEKS[i].long + (w.week === FIRST_WEEK ? ", OrderDesk starts" : ""),
              String(w.requests),
              hours(w.turnaround),
              hours(w.quotingHours),
              points(w.shortLineMargin),
            ]),
          }}
        >
          <div className="grid gap-x-10 gap-y-7 @lg:grid-cols-2">
            <Small title="Requests that came in">
              <ColumnChart
                label="Requests by week"
                name="requests"
                x={WEEKS}
                values={HISTORY.map((w) => w.requests)}
                format={count}
                height={HEIGHT}
                split={STARTS}
              />
            </Small>
            <Small title="Hours from request to quote">
              <LineChart
                label="Hours from request to quote by week"
                x={WEEKS}
                series={[{ name: "to quote", values: HISTORY.map((w) => w.turnaround) }]}
                format={hours}
                height={HEIGHT}
                split={STARTS}
              />
            </Small>
            <Small title="Hours everyone spent quoting">
              <ColumnChart
                label="Hours spent quoting by week"
                name="quoting"
                x={WEEKS}
                values={HISTORY.map((w) => w.quotingHours)}
                format={hours}
                height={HEIGHT}
                split={STARTS}
              />
            </Small>
            <Small title="Margin on short-priced lines">
              <LineChart
                label="Margin on short-priced lines by week"
                x={WEEKS}
                series={[{ name: "margin", values: HISTORY.map((w) => w.shortLineMargin) }]}
                format={points}
                tick={(v) => `${v}%`}
                height={HEIGHT}
                split={STARTS}
              />
            </Small>
          </div>
        </ChartFrame>
      </div>
    </Section>
  );
}
