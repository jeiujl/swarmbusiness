// @vitest-environment jsdom
import { cleanup, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportScreen } from "@/features/report/report-screen";
import { RevenueScreen } from "@/features/revenue/revenue-screen";
import type { ResolvedCall } from "@/lib/types";
import { resolvedCall } from "../lib/activity";
import { openScreen, TODAY } from "./screen";

let calls: ResolvedCall[] = [];
vi.mock("next/navigation", async () => (await import("./screen")).mockNavigation());
vi.mock("@/store", async (original) => ({
  ...(await original<typeof import("@/store")>()),
  useCalls: () => calls,
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${TODAY}T10:00:00`) });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const open = (some: ResolvedCall[]) => {
  calls = some;
  openScreen(RevenueScreen, "/revenue");
  return document.body.textContent ?? "";
};

describe("the dashboard with hardly any calls", () => {
  it("says what would be here, and how to get it", () => {
    const text = open([]);
    expect(text).toContain("No missed calls in the last 30 days");
    expect(screen.getByRole("link", { name: "Open the simulator" }).getAttribute("href")).toBe("/");
    expect(screen.queryAllByRole("region")).toEqual([]);
  });

  it("does not take an answered call for a missed one", () => {
    const answered = { disposition: "answered", result: "answered", textBackSec: null } as const;
    expect(open([resolvedCall({ call: answered })])).toContain(
      "No missed calls in the last 30 days",
    );
  });

  it("holds up with a single call", () => {
    const text = open([resolvedCall({ job: { valueOverride: 650 } })]);
    expect(text).toContain("1 job booked from 1 recovered conversation, out of 1 missed call.");
    expect(text).toContain("1 call, after hours.");
    expect(text).toContain("They brought back all of the $650.");
    expect(text).toContain("All within 8 seconds.");
    expect(text).toContain("Nobody is deciding right now.");
    expect(screen.queryByRole("link", { name: "See who is deciding" })).toBeNull();
    expect(document.body.innerHTML).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("explains the panels that have nothing to show", () => {
    const text = open([resolvedCall({ call: { replied: false, textBackSec: null } })]);
    expect(text).toContain("No booked jobs yet");
    expect(text).toContain("No texts yet");
    const ended = screen.getByRole("region", { name: "How every missed call ended" });
    expect(within(ended).getAllByRole("listitem")).toHaveLength(2);
  });
});

describe("before the browser has read its settings", () => {
  it("shows the title and no figures", () => {
    calls = [resolvedCall({ job: { valueOverride: 650 } })];
    for (const [Screen, title] of [
      [RevenueScreen, "Recovered revenue"],
      [ReportScreen, "Monthly report"],
    ] as const) {
      const html = renderToStaticMarkup(<Screen />);
      expect(html).toContain(`>${title}</h1>`);
      expect(html).not.toContain("$");
    }
  });
});
