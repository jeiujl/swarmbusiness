import type { CSSProperties, ReactNode } from "react";
import { ColumnDrawing } from "@/components/charts/column-drawing";
import { Legend } from "@/components/charts/legend";
import { Logomark } from "@/components/shell/logomark";
import { RecoveryFunnel } from "@/components/track/recovery-funnel";
import { cn } from "@/lib/cn";
import { count, plural } from "@/lib/format";
import type { Report } from "@/lib/report";
import { pagesAfterSummary, SHEET, type ReportSection } from "@/lib/report-pages";
import { columnTick, HOURS_SERIES, spanName } from "../revenue/words";
import { ReportTable } from "./report-table";

/** What the page plan reckons with, handed to the styles below. */
const SIZES = {
  "--title": `${SHEET.title}px`,
  "--columns": `${SHEET.columns}px`,
  "--row": `${SHEET.row}px`,
  "--total": `${SHEET.total}px`,
  "--gap": `${SHEET.gap}px`,
} as CSSProperties;

/**
 * The report on paper. It draws what `buildReport` worked out and takes nothing from the browser, so
 * the same markup can become a file. Where there is room for a Letter page it looks exactly as it
 * prints; on a phone the pages run together into one long sheet.
 */
export function ReportPaper({ report }: { report: Report }) {
  // With nothing missed there is nothing to list, and the rules fit under the headline.
  const pages = report.metrics.missed > 0 ? pagesAfterSummary(report) : [];
  const of = pages.length + 1;
  return (
    <article
      aria-labelledby="report-title"
      style={SIZES}
      // On paper always as wide as Letter: a printer with other paper or margins of its own then scales
      // the page to fit, and the layout stays the same.
      className="@container/paper mx-auto max-w-[816px] print:w-[816px]"
    >
      <div className="flex flex-col @[780px]/paper:gap-5 print:block">
        <Page number={1} of={of} report={report}>
          <Summary report={report} />
        </Page>
        {pages.map((sections, index) => (
          <Page key={index} number={index + 2} of={of} report={report}>
            <div className="flex flex-col gap-8 pt-8 @[780px]/paper:gap-(--gap) @[780px]/paper:pt-0">
              {sections.map((section) => (
                <Section key={section.kind} section={section} report={report} />
              ))}
            </div>
          </Page>
        ))}
      </div>
    </article>
  );
}

function Page({
  number,
  of,
  report,
  children,
}: {
  number: number;
  of: number;
  report: Report;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={`Page ${number} of ${of}`}
      className={cn(
        "surface-paper flex flex-col px-4 [print-color-adjust:exact]",
        // On a phone the pages join up into one sheet, so only the ends of it get a margin and corners.
        "@max-[780px]/paper:first:rounded-t-md @max-[780px]/paper:first:pt-5 @max-[780px]/paper:last:rounded-b-md @max-[780px]/paper:last:pb-5",
        "@[780px]/paper:h-[1056px] @[780px]/paper:overflow-hidden @[780px]/paper:rounded-xs @[780px]/paper:px-11 @[780px]/paper:pt-11 @[780px]/paper:pb-8",
        // A hair short of the paper, or a rounding error would add an empty page after every full one.
        "print:max-h-[1055px] print:break-after-page print:rounded-none print:last:break-after-auto",
      )}
    >
      {number > 1 && (
        <p className="mb-5 flex h-6 items-start justify-between text-xs text-muted @max-[780px]/paper:hidden">
          <span>
            {report.title}, {report.shop.name}
          </span>
          <span>{report.period.label}</span>
        </p>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      <p
        className={cn(
          "mt-6 flex items-end justify-between gap-6 border-t border-line pt-2 text-xs text-muted",
          number < of && "@max-[780px]/paper:hidden",
        )}
      >
        <span>{report.foot}</span>
        <span className="whitespace-nowrap @max-[780px]/paper:hidden">
          Page {number} of {of}
        </span>
      </p>
    </section>
  );
}

function Summary({ report }: { report: Report }) {
  const { metrics, missedOverTime } = report;
  return (
    <>
      <header className="flex flex-col gap-3 border-b-3 border-navy-950 pb-4 @[780px]/paper:flex-row @[780px]/paper:items-end @[780px]/paper:justify-between">
        <div className="flex items-center gap-3.5">
          <span className="grid size-13 shrink-0 place-items-center rounded-md bg-navy-950">
            <Logomark className="size-10" />
          </span>
          <div className="min-w-0">
            <h2 id="report-title" className="text-2xl @[780px]/paper:text-3xl">
              {report.title}
            </h2>
            <p className="mt-1 text-md">
              {report.shop.name}, {report.shop.place}
            </p>
          </div>
        </div>
        <p className="text-base @[780px]/paper:text-right">
          <span className="block font-semibold">{report.period.label}</span>
          <span className="text-muted">Prepared {report.preparedOn}</span>
        </p>
      </header>

      <p className="mt-6 font-display text-2xl leading-tight font-bold @[780px]/paper:text-3xl @[780px]/paper:leading-[1.08]">
        {report.headline}
      </p>

      {metrics.missed === 0 ? (
        <div className="mt-8">
          <Counting report={report} />
        </div>
      ) : (
        <>
          <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 @[780px]/paper:grid-cols-5 @[780px]/paper:gap-x-0 @[780px]/paper:divide-x @[780px]/paper:divide-line">
            {report.figures.map((figure) => (
              <li
                key={figure.id}
                className="@[780px]/paper:px-3.5 @[780px]/paper:first:pl-0 @[780px]/paper:last:pr-0"
              >
                <p className="font-display text-2xl leading-none font-bold tabular-nums">
                  {figure.value}
                </p>
                <p className="mt-1.5 text-sm">{figure.label}</p>
                <p className="mt-0.5 text-xs text-muted">{figure.detail}</p>
              </li>
            ))}
          </ul>

          <h3 className="mt-8 mb-4 text-xl">From missed call to booked job</h3>
          <RecoveryFunnel counts={report.funnel.counts} notes={report.funnel.notes} />

          <div className="mt-8 mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h3 className="text-xl">Missed calls by {missedOverTime.by}</h3>
            <Legend items={HOURS_SERIES} />
          </div>
          <ColumnDrawing
            label={`Missed calls by ${missedOverTime.by}. ${plural(metrics.missed, "call")} in all, ${count(metrics.afterHours)} of them after hours.`}
            series={HOURS_SERIES}
            height={120}
            columns={missedOverTime.spans.map((span, index) => ({
              id: span.range.from,
              title: spanName(span.range),
              tick: columnTick(missedOverTime, index),
              values: [span.afterHours, span.businessHours],
            }))}
          />

          <h3 className="mt-7 mb-2.5 text-xl">What stands out</h3>
          <ul className="grid gap-x-6 gap-y-3 @[780px]/paper:auto-cols-fr @[780px]/paper:grid-flow-col">
            {report.findings.map((finding) => (
              <li key={finding}>{finding}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function Section({ section, report }: { section: ReportSection; report: Report }) {
  if (section.kind === "counting") return <Counting report={report} />;
  const { rows, first, last } = section;
  const recovered = section.kind === "jobs";
  const title = recovered ? "Recovered jobs" : "Still open";
  return (
    <div>
      <div
        className={cn(
          "pb-2 @[780px]/paper:h-(--title) @[780px]/paper:pb-0",
          !first && "@max-[780px]/paper:hidden",
        )}
      >
        <h3 className="text-xl">{first ? title : `${title}, continued`}</h3>
        {first && (
          <p className="mt-1 text-muted @[780px]/paper:text-sm">
            {recovered ? report.jobsSummary : report.openSummary}
          </p>
        )}
      </div>
      {rows.length > 0 && (
        <ReportTable
          caption={first ? title : `${title}, continued`}
          rows={rows}
          total={recovered && last ? { label: report.totalLabel, value: report.total } : undefined}
        />
      )}
    </div>
  );
}

function Counting({ report }: { report: Report }) {
  const { rules, notes } = report.counting;
  return (
    <div>
      <h3 className="mb-3 text-xl">How this is counted</h3>
      <dl className="grid gap-x-8 gap-y-3 text-sm @[780px]/paper:grid-cols-2">
        {rules.map(({ term, rule }) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd className="text-steel-700">{rule}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 border-t border-line pt-3 text-sm text-steel-700">
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>
    </div>
  );
}
