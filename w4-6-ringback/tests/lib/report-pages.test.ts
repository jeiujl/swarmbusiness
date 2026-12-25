import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { lastDays } from "@/lib/metrics";
import { buildReport, type OpenJob, type ReportJob } from "@/lib/report";
import { pagesAfterSummary, SHEET, type ReportSection } from "@/lib/report-pages";
import { seededMonth, TODAY } from "./activity";

const job = (index: number): ReportJob => ({
  id: `NL-${2000 + index}`,
  day: "2026-12-20",
  date: "Sun Dec 20",
  customer: "Priya",
  area: "East York",
  kind: "Clogged drain",
  tech: "Marco",
  value: 285,
});
const jobs = (count: number) => Array.from({ length: count }, (_, index) => job(index));
const open = (count: number): OpenJob[] =>
  jobs(count).map((row) => ({ ...row, status: "quote_sent" as const }));

const heightOf = (section: ReportSection) => {
  if (section.kind === "counting") return SHEET.counting;
  if (section.rows.length === 0) return SHEET.title;
  const total = section.kind === "jobs" && section.last ? SHEET.total : 0;
  return SHEET.title + SHEET.columns + section.rows.length * SHEET.row + total;
};
const rowsOf = (pages: ReportSection[][], kind: "jobs" | "open") =>
  pages.flat().flatMap((section) => (section.kind === kind ? [...section.rows] : []));

function check(pages: ReportSection[][], all: { jobs: ReportJob[]; open: OpenJob[] }) {
  expect(rowsOf(pages, "jobs")).toEqual(all.jobs);
  expect(rowsOf(pages, "open")).toEqual(all.open);
  for (const page of pages) {
    expect(page.length).toBeGreaterThan(0);
    const height = page.reduce(
      (sum, section) => sum + heightOf(section),
      (page.length - 1) * SHEET.gap,
    );
    expect(height).toBeLessThanOrEqual(SHEET.body);
  }
  const sections = pages.flat();
  expect(sections.filter((section) => section.kind === "counting")).toHaveLength(1);
  expect(sections.at(-1)?.kind).toBe("counting");
  for (const kind of ["jobs", "open"] as const) {
    const parts = sections.flatMap((section) => (section.kind === kind ? [section] : []));
    expect(parts.map((part) => part.first)).toEqual(parts.map((_, index) => index === 0));
    expect(parts.map((part) => part.last)).toEqual(parts.map((_, i) => i === parts.length - 1));
    if (parts.length > 1) expect(parts.at(-1)?.rows.length).toBeGreaterThanOrEqual(2);
  }
}

describe("pagesAfterSummary", () => {
  it("fits any number of jobs on its pages, each row once and in order", () => {
    for (let many = 0; many <= 130; many += 1) {
      for (const waiting of [0, 1, 9, 40]) {
        const all = { jobs: jobs(many), open: open(waiting) };
        check(pagesAfterSummary(all), all);
      }
    }
  });

  it("keeps a table together when one page can hold it", () => {
    const pages = pagesAfterSummary({ jobs: jobs(24), open: open(9) });
    const parts = pages.flat().filter((section) => section.kind !== "counting");
    expect(parts).toHaveLength(2);
    expect(pages[0]?.map((section) => section.kind)).toEqual(["jobs"]);
  });

  it("never leaves the total alone at the top of a page", () => {
    const most = Math.floor((SHEET.body - SHEET.title - SHEET.columns - SHEET.total) / SHEET.row);
    const [first, second] = pagesAfterSummary({ jobs: jobs(most + 1), open: [] });
    expect(first?.[0]).toMatchObject({ kind: "jobs", first: true, last: false });
    expect(second?.[0]).toMatchObject({ kind: "jobs", first: false, last: true });
    expect(rowsOf([second ?? []], "jobs").length).toBe(2);
  });

  it.each(SHOPS.flatMap((shop) => [7, 30].map((days) => ({ shop, days, name: shop.shortName }))))(
    "gives $name's $days days two pages at the most",
    ({ shop, days }) => {
      const report = buildReport({
        shop,
        hours: defaultSettings(shop).hours,
        calls: seededMonth(shop).calls,
        range: lastDays(days, TODAY),
        preparedOn: TODAY,
      });
      const pages = pagesAfterSummary(report);
      check(pages, report);
      expect(pages.length).toBeLessThanOrEqual(2);
    },
  );
});
