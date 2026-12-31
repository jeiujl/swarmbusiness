"use client";

import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui";
import type { Report, ReportId } from "@/lib/export/report-model";
import { REPORT_DEFAULTS, type ReportFilters } from "@/lib/export/report-records";
import { ReportFiles } from "./report-files";
import { ReportList, ReportPicker } from "./report-list";

/** With room for a list beside the sheet, the list stays in place while the sheet scrolls. */
const WIDE = {
  frame: "@min-[1040px]:grid @min-[1040px]:grid-cols-[296px_minmax(0,1fr)]",
  index:
    "@min-[1040px]:sticky @min-[1040px]:top-0 @min-[1040px]:block @min-[1040px]:max-h-dvh @min-[1040px]:self-start @min-[1040px]:overflow-y-auto @min-[1040px]:px-5",
  desk: "@min-[1040px]:border-t-0 @min-[1040px]:border-l @min-[1040px]:px-5 @min-[1040px]:pt-8",
};

/** Where a report is chosen and saved, and the desk its sheet lies on. */
export function ReportsFrame({
  current,
  filters,
  report,
  onPick,
  children,
}: {
  /** Null while the address has not been read. */
  current: ReportId | null;
  filters: ReportFilters;
  /** Null while it is being worked out. */
  report: Report | null;
  onPick: (report: ReportId) => void;
  children: ReactNode;
}) {
  return (
    <div className="@container flex min-h-full flex-col">
      <div className={`flex flex-1 flex-col ${WIDE.frame}`}>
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
            onPick={onPick}
            className="w-full sm:w-auto sm:min-w-52 sm:flex-1 lg:max-w-72 @min-[1040px]:hidden"
          />
          <section aria-label="Save or print" className="max-sm:w-full @min-[1040px]:mt-7">
            <h2 className="mb-3 text-lead font-semibold @max-[1040px]:hidden">Save or print</h2>
            <div className="grid grid-cols-2 gap-2 sm:@max-[1040px]:flex @min-[1040px]:flex @min-[1040px]:flex-wrap @min-[1040px]:[&>button]:min-w-[7.625rem] @min-[1040px]:[&>button]:flex-1 @min-[1040px]:[&>button]:px-2">
              <ReportFiles report={report} />
            </div>
          </section>
        </div>
        <div className={`flex-1 border-t border-line bg-desk pt-5 max-sm:pt-4 sm:px-6 sm:pb-10 ${WIDE.desk}`}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** The desk while the requests are being read, with the sheet where it will be. */
export const SheetPlaceholder = () => (
  <div aria-hidden="true" className="mx-auto max-w-[816px]">
    <Skeleton className="mb-4 h-8 w-80 touch:h-10 max-sm:mx-5" />
    <Skeleton className="aspect-[17/22] w-full bg-paper shadow-paper" />
  </div>
);

/** The page before the address has been read: everything but the report. */
export const ReportsLoading = () => (
  <ReportsFrame current={null} filters={REPORT_DEFAULTS} report={null} onPick={() => undefined}>
    <SheetPlaceholder />
  </ReportsFrame>
);
