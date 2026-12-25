"use client";

import { Download, FileChartColumn, FileSpreadsheet, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { Skeleton } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import {
  downloadReportCsv,
  downloadReportHtml,
  downloadReportPdf,
  printReport,
} from "@/lib/export/downloads";
import { tablesOf } from "@/lib/export/report-csv";
import { reportSheetHtml } from "@/lib/export/report-html";
import type { Report, ReportId } from "@/lib/export/report-model";
import { REPORT_DEFAULTS, type ReportFilters } from "@/lib/export/report-records";
import { buildReport, reportFor, REPORTS } from "@/lib/export/reports";
import { useFilters, useNow } from "@/lib/hooks";
import { useDesk, useMe } from "@/lib/store";
import { ReportFiles } from "./report-files";
import { ReportFilterRow } from "./report-filters";
import { ReportList, ReportPicker, reportHref } from "./report-list";
import { ReportPaper } from "./report-paper";
import { useRecords } from "./use-records";

/** Six reports on the quotes and requests of this desk, each shown as it prints. */
export function ReportsView() {
  const now = useNow();
  const me = useMe();
  const brand = useDesk((s) => s.brand);
  const records = useRecords();
  const [filters, change] = useFilters(REPORT_DEFAULTS);
  const current = reportFor(filters.report).id;
  const report = useMemo(
    () => (now && records ? buildReport(records, filters, now, me.name) : null),
    [records, filters, now, me.name],
  );
  const html = useMemo(() => report && reportSheetHtml(report, brand), [report, brand]);
  useReportCommands(report, filters, current);
  useTopOnChange(current);

  return (
    <div className="@container min-h-full">
      <div className={`flex min-h-full flex-col ${WIDE.frame}`}>
        <div className={`flex flex-wrap items-start justify-between gap-4 px-5 pt-8 pb-5 sm:px-6 ${WIDE.index}`}>
          <div className="w-full">
            <h1 className="text-title font-semibold">Reports</h1>
            <p className="mt-1.5 text-pretty text-ink-2">
              Each one prints as you see it, and its files have the same numbers.
            </p>
          </div>
          <ReportList filters={filters} current={current} className="mt-6 -mx-3 @max-[1040px]:hidden" />
          <ReportPicker
            current={current}
            onPick={(report) => change({ report, kind: "", copy: "" })}
            className="w-full sm:w-auto sm:min-w-52 sm:flex-1 lg:max-w-72 @min-[1040px]:hidden"
          />
          <section aria-label="Save or print" className="max-sm:w-full @min-[1040px]:mt-7">
            <h2 className="mb-3 text-lead font-semibold @max-[1040px]:hidden">Save or print</h2>
            <div className="grid grid-cols-2 gap-2 sm:@max-[1040px]:flex @min-[1040px]:grid-cols-[auto_auto] @min-[1040px]:[&>button]:px-2">
              <ReportFiles report={report} />
            </div>
          </section>
        </div>
        <div className={`flex-1 border-t border-line bg-desk pt-5 max-sm:pt-4 sm:px-6 sm:pb-10 ${WIDE.desk}`}>
          <p role="status" className="sr-only">
            {report ? [report.subject, report.title, report.period, report.scope].filter(Boolean).join(", ") : "Working it out"}
          </p>
          {report && records && now && html ? (
            <div className="mx-auto max-w-[816px]">
              <div className="mb-4 max-sm:px-5">
                <ReportFilterRow report={report} records={records} filters={filters} now={now} change={change} />
                {report.forCustomer ? (
                  <p className="mt-2.5 text-small text-ink-2">
                    To leave with the customer. It has no margin and no account notes, and only quotes they have seen.
                  </p>
                ) : null}
              </div>
              <ReportPaper html={html} />
            </div>
          ) : (
            <Placeholder />
          )}
        </div>
      </div>
    </div>
  );
}

/** With room for a list beside the sheet, the list stays in place while the sheet scrolls. */
const WIDE = {
  frame: "@min-[1040px]:grid @min-[1040px]:grid-cols-[296px_minmax(0,1fr)]",
  index:
    "@min-[1040px]:sticky @min-[1040px]:top-0 @min-[1040px]:block @min-[1040px]:max-h-dvh @min-[1040px]:self-start @min-[1040px]:overflow-y-auto @min-[1040px]:px-5",
  desk: "@min-[1040px]:border-t-0 @min-[1040px]:border-l @min-[1040px]:px-5 @min-[1040px]:pt-8",
};

/** Another report starts at its first line. */
function useTopOnChange(current: ReportId) {
  const shown = useRef(current);
  useEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    document.getElementById("main")?.scrollTo({ top: 0 });
  }, [current]);
}

function useReportCommands(report: Report | null, filters: ReportFilters, current: ReportId) {
  const router = useRouter();
  const brand = useDesk((s) => s.brand);

  useCommands(
    useMemo((): Command[] => {
      const at = REPORTS.findIndex(({ id }) => id === current);
      const step = (by: 1 | -1) => () =>
        router.push(reportHref(filters, REPORTS[(at + by + REPORTS.length) % REPORTS.length].id));
      return [
        { id: "reports.next", label: "Next report", group: "Reports", keys: "j", unlisted: true, run: step(1) },
        { id: "reports.previous", label: "Previous report", group: "Reports", keys: "k", unlisted: true, run: step(-1) },
        ...REPORTS.map(({ id, title, about }) => ({
          id: `reports.${id}`,
          label: title,
          group: "Reports",
          icon: FileChartColumn,
          keywords: [about, "report"],
          run: () => router.push(reportHref(filters, id)),
        })),
      ];
    }, [router, filters, current]),
  );

  useCommands(
    useMemo((): Command[] => {
      if (!report) return [];
      const group = "This report";
      return [
        { id: "report.pdf", label: "Download the PDF", group, icon: Download, run: () => void downloadReportPdf(report, brand) },
        { id: "report.html", label: "Download the HTML file", group, icon: Download, run: () => void downloadReportHtml(report, brand) },
        {
          id: "report.print",
          label: "Print the report",
          group,
          icon: Printer,
          keys: "mod+p",
          whileTyping: true,
          run: () => void printReport(report, brand),
        },
        ...tablesOf(report).map((table) => ({
          id: `report.csv.${table.name}`,
          label: `Save "${table.name}" as CSV`,
          group,
          icon: FileSpreadsheet,
          keywords: ["excel", "spreadsheet", "export"],
          run: () => void downloadReportCsv(report, table),
        })),
      ];
    }, [report, brand]),
  );
}

/** The desk while the requests are being read, with the sheet where it will be. */
const Placeholder = () => (
  <div aria-hidden="true" className="mx-auto max-w-[816px]">
    <Skeleton className="mb-4 h-8 w-80 touch:h-10 max-sm:mx-5" />
    <Skeleton className="aspect-[17/22] w-full bg-paper shadow-paper" />
  </div>
);
