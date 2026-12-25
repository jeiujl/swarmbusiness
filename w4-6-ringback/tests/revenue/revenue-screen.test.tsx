// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHOPS } from "@/data/shops";
import { RevenueScreen } from "@/features/revenue/revenue-screen";
import { filterCalls, readCallFilters } from "@/lib/call-filters";
import { money, plural } from "@/lib/format";
import { callsInRange, lastDays, summarize } from "@/lib/metrics";
import type { WeekHours } from "@/lib/types";
import * as store from "@/store";
import { finishedRun } from "../store/tab";
import { openScreen, TODAY } from "./screen";

vi.mock("next/navigation", async () => (await import("./screen")).mockNavigation());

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
  return openScreen(RevenueScreen, days ? `/revenue?days=${days}` : "/revenue");
};
const callsOf = (shopId: string, days: number) =>
  callsInRange(store.getActivity(shopId).calls, lastDays(days, TODAY));
const region = (name: string) => screen.getByRole("region", { name });
const numbersIn = (text: string) => Number(text.replace(/[^0-9.-]/g, ""));

/** Switches a chart to its table and reads the rows, cells as text. */
function tableOf(name: string) {
  const panel = within(region(name));
  fireEvent.click(panel.getByRole("button", { name: "Show the numbers as a table" }));
  const rows = [...panel.getByRole("table").querySelectorAll("tr")].map((row) =>
    [...row.cells].map((cell) => cell.textContent ?? ""),
  );
  return rows.slice(1);
}

const everyCase = SHOPS.flatMap((shop) =>
  [7, 30].map((days) => ({ shop, days, name: shop.shortName })),
);

describe.each(everyCase)("$name over $days days", ({ shop, days }) => {
  it("answers with the figures from summarize()", () => {
    open(shop.id, days);
    const metrics = summarize(callsOf(shop.id, days));
    const answer = region("What came back");
    expect(answer.textContent).toContain(money(metrics.revenue));
    expect(answer.textContent).toContain("Demo estimate");
    expect(answer.textContent).toContain(
      `${plural(metrics.booked, "job")} booked from ${plural(metrics.conversations, "recovered conversation")}, out of ${plural(metrics.missed, "missed call")}.`,
    );
    expect(answer.textContent).toContain(`${money(metrics.quotedValue)}in ${metrics.quoted} open`);

    const lamps = within(screen.getByRole("list", { name: "How far the missed calls got" }));
    expect(lamps.getAllByRole("listitem").map((lamp) => parseInt(lamp.textContent ?? ""))).toEqual([
      metrics.missed,
      metrics.textedBack,
      metrics.missed - metrics.noReply,
      metrics.conversations,
      metrics.booked,
    ]);
  });

  it("has a table behind every chart, and each adds up to the headline", () => {
    open(shop.id, days);
    const metrics = summarize(callsOf(shop.id, days));
    const sums = (rows: string[][], column: number) => {
      const body = rows.slice(0, -1).map((row) => numbersIn(row[column] ?? ""));
      const total = body.reduce((sum, value) => sum + value, 0);
      expect(numbersIn(rows.at(-1)?.[column] ?? "")).toBe(total);
      return total;
    };
    const byDay = tableOf("Missed calls by day");
    expect(byDay).toHaveLength(days + 1);
    expect([sums(byDay, 1), sums(byDay, 3)]).toEqual([metrics.afterHours, metrics.missed]);

    const byKind = tableOf("Recovered revenue by kind of job");
    expect([sums(byKind, 1), sums(byKind, 2)]).toEqual([metrics.booked, metrics.revenue]);

    expect(sums(tableOf("How every missed call ended"), 1)).toBe(metrics.missed);
    expect(sums(tableOf("How fast the first text went out"), 1)).toBe(metrics.textedBack);

    const week = tableOf("When calls get missed").flatMap((row) => row.slice(1).map(Number));
    expect(week.reduce((sum, value) => sum + value, 0)).toBe(metrics.missed);

    const split = tableOf("After hours").map((row) => row.slice(1).map(numbersIn));
    expect(split.map(([closed = 0, opened = 0]) => closed + opened)).toEqual([
      metrics.missed,
      metrics.booked,
      metrics.revenue,
    ]);
    expect(split[2]?.[0]).toBe(metrics.afterHoursRevenue);
  });

  it("opens the call log on exactly the calls a mark stands for", () => {
    open(shop.id, days);
    const { calls } = store.getActivity(shop.id);
    const found = (link: HTMLElement) => {
      const { pathname, searchParams } = new URL((link as HTMLAnchorElement).href);
      expect(pathname).toBe("/calls");
      return filterCalls(calls, readCallFilters(searchParams), TODAY);
    };
    const marks = within(region("Missed calls by day")).getAllByRole("link");
    for (const mark of marks) {
      expect(mark.getAttribute("aria-label")).toContain(
        `: ${plural(found(mark).length, "missed call")}`,
      );
    }
    // Moved visits are filed under Booked in the log, and both panels that lead there say so.
    const isMoved = (call: { job: { rescheduled: boolean } | null }) => call.job?.rescheduled;
    for (const row of within(region("How every missed call ended")).getAllByRole("link")) {
      const [, label, said] = /^(.+?): (\d+)/.exec(row.textContent ?? "") ?? [];
      const listed = found(row);
      const moved = listed.filter(isMoved).length;
      const expected = { Booked: listed.length - moved, "Moved a visit": moved }[label ?? ""];
      expect(Number(said), label).toBe(expected ?? listed.length);
    }
    const kinds = region("Recovered revenue by kind of job");
    let withMoved = 0;
    for (const row of within(kinds).getAllByRole("link")) {
      const listed = found(row);
      const won = listed.filter((call) => !isMoved(call));
      withMoved += listed.length - won.length;
      const worth = won.reduce((sum, call) => sum + (call.job?.value ?? 0), 0);
      expect(row.textContent).toContain(`: ${money(worth)}, ${plural(won.length, "job")}.`);
    }
    const note = within(kinds).queryByText(
      "The call log lists moved visits of the same kind as well.",
    );
    expect(note !== null).toBe(withMoved > 0);

    const after = screen.getByRole("link", { name: "See the after-hours calls" });
    expect(found(after)).toHaveLength(summarize(callsOf(shop.id, days)).afterHours);
    const quotes = screen.getByRole("link", { name: "See who is deciding" });
    expect(found(quotes)).toHaveLength(summarize(callsOf(shop.id, days)).quoted);
  });
});

describe("the period", () => {
  it("opens on 30 days, and compares only when the history has the days for it", () => {
    open();
    expect(screen.getByRole("radio", { name: "30 days" })).toHaveProperty("checked", true);
    expect(screen.queryByText(/days before/)).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("");

    fireEvent.click(screen.getByRole("radio", { name: "7 days" }));
    expect(window.location.search).toBe("?days=7");
    expect(screen.getByRole("status").textContent).toBe("$5,940 recovered in the last 7 days.");
    expect(screen.getByText("The 7 days before brought back $4,860 from 9 jobs.")).toBeTruthy();
  });

  it("goes along to the report", () => {
    open(NORTHLINE.id, 7);
    const link = screen.getByRole("link", { name: "Monthly report" });
    expect(link.getAttribute("href")).toBe("/report?days=7");
  });

  it("keeps what else the address says", () => {
    open();
    window.history.replaceState(null, "", "/revenue?shop=northline");
    fireEvent.click(screen.getByRole("radio", { name: "7 days" }));
    expect(window.location.search).toBe("?shop=northline&days=7");
  });
});

describe("what changes the page while it is open", () => {
  const headline = () => region("What came back").textContent ?? "";

  it("a call finished in the simulator", () => {
    open();
    expect(headline()).toContain("$17,175");
    act(() => store.recordRun(finishedRun(store, NORTHLINE, "burst-pipe")));
    expect(headline()).toContain("$17,825");
    expect(headline()).toContain("32 jobs booked from 47 recovered conversations, out of 68");
  });

  it("a price in Settings", () => {
    open();
    const burst = callsOf(NORTHLINE.id, 30).filter(
      (call) => call.job?.issueId === "burst_pipe" && call.job.status === "booked",
    ).length;
    const { jobValues } = store.getSettings(NORTHLINE.id);
    act(() =>
      store.updateSettings(NORTHLINE.id, { jobValues: { ...jobValues, burst_pipe: 1650 } }),
    );
    expect(burst).toBeGreaterThan(0);
    expect(headline()).toContain(money(17_175 + burst * 1000));
  });

  it("the hours in Settings", () => {
    open();
    expect(region("After hours").textContent).toContain("61%of missed calls came after hours");
    const { hours } = store.getSettings(NORTHLINE.id);
    act(() =>
      store.updateSettings(NORTHLINE.id, {
        hours: hours.map((day) => ({ ...day, open: false })) as WeekHours,
      }),
    );
    const panel = region("After hours").textContent ?? "";
    expect(panel).toContain("Closed all week.");
    expect(panel).toContain("100%of missed calls came after hours");
    expect(panel).toContain("They brought back all of the $17,175.");
  });

  it("a job on the board", () => {
    open();
    const job = store.getActivity(NORTHLINE.id).jobs.find((one) => one.status === "quote_sent");
    if (!job) throw new Error("Northline has quotes out.");
    act(() => store.updateJob(job.id, { status: "booked" }));
    expect(headline()).toContain(money(17_175 + job.value));
    expect(headline()).toContain("in 4 open quotes");
  });

  it("another shop", () => {
    open();
    act(() => store.setActiveShop("redcedar"));
    expect(headline()).toContain("$8,150");
  });
});

describe("getting around it", () => {
  it("has one title, and a heading for every panel under it", () => {
    open();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Recovered revenue",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "What came back",
      "Missed calls by day",
      "After hours",
      "Recovered revenue by kind of job",
      "When calls get missed",
      "How every missed call ended",
      "How fast the first text went out",
      "How this is counted",
    ]);
  });

  it("makes each plot one stop for the Tab key, on the mark that matters most", () => {
    open();
    const stops = (name: string, role: string) =>
      within(region(name))
        .getAllByRole(role)
        .filter((mark) => mark.tabIndex === 0)
        .map((mark) => mark.getAttribute("aria-label"));
    expect(stops("Missed calls by day", "link")).toEqual([
      "Friday, December 25: 8 missed calls, 3 after hours and 5 business hours.",
    ]);
    expect(stops("When calls get missed", "gridcell")).toEqual([
      "Friday, 6 PM to 7 PM: 5 missed calls",
    ]);
    expect(stops("How fast the first text went out", "img")).toHaveLength(1);
  });

  it("explains itself, and leads to where the hours and prices are", () => {
    open();
    const rules = region("How this is counted");
    expect(rules.textContent).toContain("Every value is a demo estimate, not an invoice.");
    const links = within(rules).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Change business hours", expect.stringMatching(/^\/settings/)],
      ["Change job values", expect.stringMatching(/^\/settings/)],
    ]);
    expect(rules.querySelectorAll("dt")).toHaveLength(6);
  });
});
