// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHOPS } from "@/data/shops";
import { ReportScreen } from "@/features/report/report-screen";
import { callLogCsv } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { money, plural } from "@/lib/format";
import { callsInRange, lastDays, summarize } from "@/lib/metrics";
import * as store from "@/store";
import { openScreen, TODAY } from "../revenue/screen";
import { finishedRun } from "../store/tab";

vi.mock("next/navigation", async () => (await import("../revenue/screen")).mockNavigation());
vi.mock("@/lib/download", () => ({ downloadFile: vi.fn() }));

const [NORTHLINE] = SHOPS as [(typeof SHOPS)[number]];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${TODAY}T10:00:00`) });
  store.resetDemo();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const open = (shopId = NORTHLINE.id, days?: number) => {
  act(() => store.setActiveShop(shopId));
  return openScreen(ReportScreen, days ? `/report?days=${days}` : "/report");
};
const callsOf = (shopId: string, days: number) =>
  callsInRange(store.getActivity(shopId).calls, lastDays(days, TODAY));
const paper = () => screen.getByRole("article", { name: "Recovered Revenue Report" });

const everyCase = SHOPS.flatMap((shop) =>
  [7, 30].map((days) => ({ shop, days, name: shop.shortName })),
);

describe.each(everyCase)("$name over $days days", ({ shop, days }) => {
  it("lists every recovered job, and they come to the headline", () => {
    open(shop.id, days);
    const metrics = summarize(callsOf(shop.id, days));
    const lines = within(paper())
      .getAllByRole("table")
      .filter((table) => table.getAttribute("aria-label")?.startsWith("Recovered jobs"))
      .flatMap((table) => within(table).getAllByRole("row").slice(1))
      .map((row) =>
        within(row)
          .getAllByRole("cell")
          .map((cell) => cell.textContent ?? ""),
      );
    const total = lines.pop();
    expect(total).toEqual([
      `${plural(metrics.booked, "recovered job")} in all`,
      money(metrics.revenue),
    ]);
    expect(lines).toHaveLength(metrics.booked);
    const values = lines.map((cells) => Number((cells.at(-1) ?? "").replace(/[$,]/g, "")));
    expect(values.reduce((sum, value) => sum + value, 0)).toBe(metrics.revenue);
    expect(paper().textContent).toContain(`worth an estimated ${money(metrics.revenue)}.`);
  });

  it("says on every page whose it is, which page it is and that it is a demo", () => {
    open(shop.id, days);
    const pages = within(paper()).getAllByRole("region", { name: /^Page \d+ of \d+$/ });
    expect(pages.length).toBeGreaterThan(1);
    pages.forEach((page, index) => {
      expect(page.textContent).toContain(shop.name);
      expect(page.textContent).toContain(`Page ${index + 1} of ${pages.length}`);
      expect(page.textContent).toContain(
        "Demo data for a fictional shop. Job values are estimates and the conversations are simulated.",
      );
    });
  });
});

describe("the toolbar", () => {
  it("changes the period of the whole report", () => {
    open();
    expect(paper().textContent).toContain("Nov 26 to Dec 25, 2026");
    fireEvent.click(screen.getByRole("radio", { name: "7 days" }));
    expect(paper().textContent).toContain("Dec 19 to Dec 25, 2026");
    expect(paper().textContent).toContain("worth an estimated $5,940.");
    expect(window.location.search).toBe("?days=7");
  });

  it("saves the call log of the same period", () => {
    open(NORTHLINE.id, 7);
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    expect(downloadFile).toHaveBeenCalledExactlyOnceWith(
      "ringback-northline-call-log-2026-12-19-to-2026-12-25.csv",
      callLogCsv(callsOf(NORTHLINE.id, 7)),
      "text/csv;charset=utf-8",
    );
  });

  it("prints, and lends the page the file's name while it does", () => {
    const names: string[] = [];
    document.title = "Monthly report";
    vi.stubGlobal("print", () => {
      window.dispatchEvent(new Event("beforeprint"));
      names.push(document.title);
      window.dispatchEvent(new Event("afterprint"));
    });
    open();
    fireEvent.click(screen.getByRole("button", { name: "Print or save as PDF" }));
    expect(names).toEqual(["ringback-northline-recovered-revenue-report-2026-11-26-to-2026-12-25"]);
    expect(document.title).toBe("Monthly report");
  });
});

describe("the paper", () => {
  it("takes in a call as soon as it is finished", () => {
    open();
    act(() => store.recordRun(finishedRun(store, NORTHLINE, "burst-pipe")));
    expect(paper().textContent).toContain(
      "32 of the 68 calls Northline missed became booked jobs, worth an estimated $17,825.",
    );
  });

  it("shows what is still open apart from what came in", () => {
    open();
    const open_ = within(paper()).getByRole("table", { name: "Still open" });
    const rows = within(open_).getAllByRole("row").slice(1);
    expect(rows.filter((row) => row.textContent?.includes("Quote sent"))).toHaveLength(5);
    expect(rows.filter((row) => row.textContent?.includes("Needs callback"))).toHaveLength(4);
    expect(paper().textContent).toContain(
      "5 quotes worth $8,300 and 4 callbacks. None of this is in the total.",
    );
  });

  it("has one title for the screen and one for the paper", () => {
    open();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Monthly report",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Recovered Revenue Report",
    ]);
  });
});
