import { afterEach, expect, it, vi } from "vitest";
import { summarize } from "@/lib/metrics";
import { getActivity, getActiveShop, getSettings, demoDay, getDefaultSettings } from "@/store";
import { setNow } from "./tab";

// No jsdom here: this is what the store does while a page is drawn on the server.
afterEach(() => {
  vi.useRealTimers();
});

it("has no window to lean on", () => {
  expect(typeof window).toBe("undefined");
});

it("answers with the factory demo", () => {
  setNow("2026-12-23");
  expect(getActiveShop().id).toBe("northline");
  expect(getSettings("summit")).toBe(getDefaultSettings("summit"));
  expect(summarize(getActivity("redcedar").calls).revenue).toBe(8150);
});

it("moves on to the next day by itself, because a server can stay up for weeks", () => {
  for (const day of ["2026-12-23", "2026-12-24", "2027-07-14"]) {
    setNow(day);
    expect(demoDay()).toBe(day);
    const { calls } = getActivity("summit");
    expect(calls[0]?.at.slice(0, 10)).toBe(day);
    expect(getActivity("summit").calls).toBe(calls);
  }
});
