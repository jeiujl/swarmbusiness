"use client";

import { Download, FileChartColumn, FileSpreadsheet, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";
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
import { ReportFilterRow } from "./report-filters";
import { reportHref } from "./report-list";
import { ReportPaper } from "./report-paper";
import { ReportsFrame, SheetPlaceholder } from "./reports-frame";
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
    <ReportsFrame
      current={current}
      filters={filters}
      report={report}
      onPick={(report) => change({ report, kind: "", copy: "" })}
    >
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
        <SheetPlaceholder />
      )}
    </ReportsFrame>
  );
}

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
  /** The report last asked for, which is not on screen yet when one press follows another quickly. */
  const wanted = useRef(current);
  useEffect(() => {
    wanted.current = current;
  }, [current]);
  const step = useCallback(
    (by: 1 | -1) => {
      const at = REPORTS.findIndex(({ id }) => id === wanted.current);
      wanted.current = REPORTS[(at + by + REPORTS.length) % REPORTS.length].id;
      router.push(reportHref(filters, wanted.current));
    },
    [router, filters],
  );

  useCommands(
    useMemo(
      (): Command[] => [
        { id: "reports.next", label: "Next report", group: "Reports", keys: "j", unlisted: true, run: () => step(1) },
        {
          id: "reports.previous",
          label: "Previous report",
          group: "Reports",
          keys: "k",
          unlisted: true,
          run: () => step(-1),
        },
        ...REPORTS.map(({ id, title, about }) => ({
          id: `reports.${id}`,
          label: title,
          group: "Reports",
          icon: FileChartColumn,
          keywords: [about, "report"],
          run: () => router.push(reportHref(filters, id)),
        })),
      ],
      [router, filters, step],
    ),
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
