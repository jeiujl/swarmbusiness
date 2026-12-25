"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button, Menu, Spinner } from "@/components/ui";
import {
  downloadReportCsv,
  downloadReportHtml,
  downloadReportPdf,
  printReport,
} from "@/lib/export/downloads";
import { tablesOf } from "@/lib/export/report-csv";
import type { Report } from "@/lib/export/report-model";
import { plural } from "@/lib/format";
import { useDesk } from "@/lib/store";

/** The report in every form it can leave in. Null while it is being worked out. */
export function ReportFiles({ report }: { report: Report | null }) {
  const brand = useDesk((s) => s.brand);
  const [busy, setBusy] = useState<string | null>(null);
  const tables = report ? tablesOf(report) : [];

  const run = async (label: string, work: () => Promise<unknown>) => {
    setBusy(label);
    await work();
    setBusy(null);
  };
  const button = (label: string, make: typeof downloadReportPdf, variant?: "primary") => (
    <Button
      variant={variant}
      disabled={!report}
      busy={busy === label}
      onClick={() => report && void run(label, () => make(report, brand))}
    >
      {label}
    </Button>
  );

  return (
    <>
      {button("Download PDF", downloadReportPdf, "primary")}
      {button("Download HTML", downloadReportHtml)}
      <Menu
        label="Save as CSV"
        align="start"
        disabled={tables.length === 0}
        items={tables.map((table) => ({
          label: table.name,
          hint: plural(table.csv.rows.length, "row"),
          onSelect: () => report && void run("Save as CSV", () => downloadReportCsv(report, table)),
        }))}
      >
        {busy === "Save as CSV" ? <Spinner /> : null}
        Save as CSV
        <ChevronDown aria-hidden="true" className="-mr-1 size-4 opacity-70" />
      </Menu>
      {button("Print", printReport)}
    </>
  );
}
