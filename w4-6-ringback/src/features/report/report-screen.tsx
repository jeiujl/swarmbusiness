"use client";

import { Download, Printer } from "lucide-react";
import { Suspense, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { callLogCsv, exportFileName } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { callsInRange, lastDays } from "@/lib/metrics";
import { DEFAULT_PERIOD, USUAL_PERIODS } from "@/lib/period";
import { buildReport } from "@/lib/report";
import { useActiveShop, useCalls, useDemoDay, useHydrated, useSettings } from "@/store";
import { BlankControl } from "../revenue/blanks";
import { PeriodControl } from "../revenue/period-control";
import { usePeriod } from "../revenue/use-period";
import { ReportPaper } from "./report-paper";

export function ReportScreen() {
  const hydrated = useHydrated();
  return <Suspense fallback={<Loading />}>{hydrated ? <Ready /> : <Loading />}</Suspense>;
}

function Header({ actions }: { actions: ReactNode }) {
  return (
    <PageHeader
      className="print:hidden"
      title="Monthly report"
      description="Print it, or save it as a PDF and forward it to whoever should see it."
      actions={actions}
    />
  );
}

function Ready() {
  const shop = useActiveShop();
  const calls = useCalls();
  const opening = useSettings();
  const today = useDemoDay();
  const { days, offered, choose } = usePeriod(calls, today);
  const report = useMemo(
    () => buildReport({ shop, opening, calls, range: lastDays(days, today), preparedOn: today }),
    [shop, opening, calls, days, today],
  );
  usePrintedFileName(report.fileName);

  const saveCsv = () => {
    const { range } = report.period;
    downloadFile(
      exportFileName(shop, "call-log", range, "csv"),
      callLogCsv(callsInRange(calls, range)),
      "text/csv;charset=utf-8",
    );
    toast("CSV downloaded");
  };

  return (
    <>
      <PaperSetup />
      <Header
        actions={
          <>
            <PeriodControl value={days} offered={offered} onChange={choose} />
            <Button icon={Download} onClick={saveCsv}>
              Download CSV
            </Button>
            <Button variant="primary" icon={Printer} onClick={() => window.print()}>
              Print or save as PDF
            </Button>
          </>
        }
      />
      <ReportPaper report={report} />
    </>
  );
}

function Loading() {
  return (
    <>
      <Header
        actions={
          <>
            <BlankControl>
              <PeriodControl value={DEFAULT_PERIOD} offered={USUAL_PERIODS} />
            </BlankControl>
            <BlankControl>
              <Button icon={Download}>Download CSV</Button>
            </BlankControl>
            <BlankControl>
              <Button icon={Printer}>Print or save as PDF</Button>
            </BlankControl>
          </>
        }
      />
      <Skeleton className="mx-auto h-[1056px] max-w-[816px]" />
    </>
  );
}

/**
 * Letter paper to the edge: the margins are part of the page, and browsers then leave out their own
 * line with the address and the date. It has to come and go with this screen, because a page rule
 * applies to whatever is printed. Older browsers only split block boxes, so the shell's row turns into
 * one.
 */
function PaperSetup() {
  return (
    <style>{`
      @page { size: Letter; margin: 0; }
      @media print { div:has(> #main) { display: block; } }
    `}</style>
  );
}

/** Browsers name the PDF after the page. While printing, that is the name of the file. */
function usePrintedFileName(name: string) {
  useEffect(() => {
    let title = document.title;
    const before = () => {
      title = document.title;
      document.title = name;
    };
    const after = () => {
      document.title = title;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [name]);
}
