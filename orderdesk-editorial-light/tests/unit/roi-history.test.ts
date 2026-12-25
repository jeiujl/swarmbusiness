import { describe, expect, it } from "vitest";
import { FIRST_WEEK, HISTORY, HISTORY_AFTER, HISTORY_BEFORE } from "@/data/history";

const after = HISTORY.filter(({ week }) => week >= FIRST_WEEK);

describe("the twelve sample weeks", () => {
  it("are twelve in a row, with the desk starting in week five", () => {
    expect(HISTORY.map(({ week }) => week)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(FIRST_WEEK).toBe(5);
  });

  it("are not a hockey stick: some weeks after the start are worse than the one before", () => {
    const worse = (of: (week: (typeof after)[number]) => number, better: "less" | "more") =>
      after.slice(1).filter((week, i) => (better === "less" ? of(week) > of(after[i]) : of(week) < of(after[i]))).length;
    expect(worse(({ turnaround }) => turnaround, "less")).toBeGreaterThanOrEqual(2);
    expect(worse(({ quotingHours }) => quotingHours, "less")).toBeGreaterThanOrEqual(2);
    expect(worse(({ shortLineMargin }) => shortLineMargin, "more")).toBeGreaterThanOrEqual(2);
  });

  it("show no sales growth that the software would have to explain", () => {
    expect(HISTORY_AFTER.requests / HISTORY_BEFORE.requests).toBeGreaterThan(0.9);
    expect(HISTORY_AFTER.requests / HISTORY_BEFORE.requests).toBeLessThan(1.1);
  });

  it("compare the same number of weeks on both sides", () => {
    expect(HISTORY_AFTER.weeks).toBe(HISTORY_BEFORE.weeks);
    expect(HISTORY_AFTER.minutesPerRequest).toBeLessThan(HISTORY_BEFORE.minutesPerRequest);
    expect(HISTORY_AFTER.turnaround).toBeLessThan(HISTORY_BEFORE.turnaround);
  });

  it("agree with the calculator's own assumption about quoting by hand", () => {
    // Seven or so lines at two minutes each.
    expect(HISTORY_BEFORE.minutesPerRequest).toBeGreaterThan(12);
    expect(HISTORY_BEFORE.minutesPerRequest).toBeLessThan(20);
  });
});
