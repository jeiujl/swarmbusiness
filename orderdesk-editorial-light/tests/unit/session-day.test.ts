import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A tab that stays open overnight. */

let visible: () => void;

async function openAt(time: string) {
  vi.setSystemTime(new Date(time));
  vi.stubGlobal("window", { setInterval, clearInterval, addEventListener: () => {} });
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: (_: string, listener: () => void) => (visible = listener),
    removeEventListener: () => {},
  });
  vi.resetModules();
  return import("@/lib/session");
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the day on the desk", () => {
  it("stands still while the day is the same, so nothing is worked out again for nothing", async () => {
    const { today, watchDay } = await openAt("2027-01-12T10:30:00");
    const morning = today();
    const changed = vi.fn();
    watchDay(changed);
    vi.advanceTimersByTime(8 * 3600_000);
    expect(changed).not.toHaveBeenCalled();
    expect(today()).toBe(morning);
  });

  it("follows the calendar within a minute, and leaves the moment the demo is dated from alone", async () => {
    const { sessionStart, today, watchDay } = await openAt("2027-01-12T23:58:00");
    const started = sessionStart();
    const changed = vi.fn();
    const stop = watchDay(changed);
    vi.advanceTimersByTime(3 * 60_000);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(today().getDate()).toBe(13);
    expect(sessionStart()).toBe(started);
    stop();
    vi.advanceTimersByTime(24 * 3600_000);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it("catches up when the tab is looked at again after a night asleep", async () => {
    const { today, watchDay } = await openAt("2027-01-12T17:00:00");
    today();
    const changed = vi.fn();
    watchDay(changed);
    vi.setSystemTime(new Date("2027-01-13T08:00:00"));
    visible();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(today().getDate()).toBe(13);
  });

  it("is asked for when an order is filed", async () => {
    const { today } = await openAt("2027-01-12T17:00:00");
    const { useDesk } = await import("@/lib/store");
    today();
    vi.setSystemTime(new Date("2027-01-13T08:00:00"));
    useDesk.getState().approveOrder("RFQ-2041");
    expect(today().getDate()).toBe(13);
  });
});
