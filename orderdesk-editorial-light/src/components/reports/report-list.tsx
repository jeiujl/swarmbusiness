"use client";

import clsx from "clsx";
import Link from "next/link";
import { Select } from "@/components/ui";
import type { ReportId } from "@/lib/export/report-model";
import { REPORT_DEFAULTS, type ReportFilters } from "@/lib/export/report-records";
import { REPORTS } from "@/lib/export/reports";

/** Another report over the same days, branch, rep and account. */
export function reportHref({ period, branch, rep, account }: ReportFilters, report: ReportId): string {
  const chosen = Object.entries({ report, period, branch, rep, account }).filter(
    ([key, value]) => value !== REPORT_DEFAULTS[key as keyof ReportFilters],
  );
  return chosen.length > 0 ? `/reports?${new URLSearchParams(chosen)}` : "/reports";
}

/** Every report with the question it answers. */
export function ReportList({
  filters,
  current,
  className,
}: {
  filters: ReportFilters;
  current: ReportId | null;
  className?: string;
}) {
  return (
    <nav aria-label="Reports" className={className}>
      <ul className="space-y-0.5">
        {REPORTS.map(({ id, title, about }) => (
          <li key={id}>
            <Link
              href={reportHref(filters, id)}
              aria-current={id === current ? "page" : undefined}
              className={clsx(
                "block rounded-control px-3 py-2 -outline-offset-2 transition-colors",
                id === current ? "bg-carbon-wash" : "hover:bg-desk",
              )}
            >
              <span className="block font-medium">{title}</span>
              <span className="block text-small text-pretty text-ink-2">{about}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The same choice where there is no room for a list. */
export const ReportPicker = ({
  current,
  onPick,
  className,
}: {
  current: ReportId | null;
  onPick: (report: ReportId) => void;
  className?: string;
}) => (
  <Select
    aria-label="Report"
    value={current ?? ""}
    onChange={(event) => onPick(event.target.value as ReportId)}
    className={className}
  >
    {current ? null : <option value="" />}
    {REPORTS.map(({ id, title }) => (
      <option key={id} value={id}>
        {title}
      </option>
    ))}
  </Select>
);
