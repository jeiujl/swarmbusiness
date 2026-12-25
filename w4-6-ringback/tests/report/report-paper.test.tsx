// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { ReportPaper } from "@/features/report/report-paper";
import { lastDays } from "@/lib/metrics";
import { buildReport } from "@/lib/report";
import type { ResolvedCall } from "@/lib/types";
import { manyCalls, NORTHLINE, resolvedCall, seededMonth, TODAY } from "../lib/activity";

afterEach(cleanup);

const reportOn = (calls: readonly ResolvedCall[], days = 30) =>
  buildReport({
    shop: NORTHLINE,
    hours: defaultSettings(NORTHLINE).hours,
    calls,
    range: lastDays(days, TODAY),
    preparedOn: TODAY,
  });

describe("ReportPaper", () => {
  it("needs no browser, so a server can print it too", () => {
    const html = renderToStaticMarkup(
      <ReportPaper report={reportOn(seededMonth(NORTHLINE).calls)} />,
    );
    expect(html).toContain("$17,175");
    expect(html).not.toMatch(/undefined|NaN|Infinity/);
  });

  it("says it plainly when there was nothing to recover", () => {
    render(<ReportPaper report={reportOn([])} />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("Northline did not miss a call in this period.");
    expect(text).toContain("How this is counted");
    expect(text).toContain("Page 1 of 1");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("What stands out")).toBeNull();
  });

  it("holds up with a single call", () => {
    render(<ReportPaper report={reportOn([resolvedCall({ job: { valueOverride: 650 } })])} />);
    const table = screen.getByRole("table", { name: "Recovered jobs" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(table.textContent).toContain("1 recovered job in all$650");
    expect(screen.getByText("Nothing is waiting on a quote or a callback.")).toBeTruthy();
  });

  it("repeats the column names on every page of a long list, and the total only on the last", () => {
    const calls = manyCalls(120, (index) => ({
      at: `2026-12-${String((index % 25) + 1).padStart(2, "0")}T10:00:00`,
      job: { valueOverride: 100 },
    }));
    render(<ReportPaper report={reportOn(calls)} />);
    const tables = screen.getAllByRole("table");
    expect(tables.map((table) => table.getAttribute("aria-label"))).toEqual([
      "Recovered jobs",
      ...tables.slice(1).map(() => "Recovered jobs, continued"),
    ]);
    for (const table of tables) {
      expect(within(table).getAllByRole("columnheader")).toHaveLength(7);
    }
    const totals = tables.map((table) => table.textContent?.includes("120 recovered jobs in all"));
    expect(totals).toEqual(tables.map((_, index) => index === tables.length - 1));
  });
});
