import { describe, expect, it } from "vitest";
import { lastDays } from "@/lib/metrics";
import {
  comparableRange,
  coversRange,
  daysIn,
  formatRange,
  periodsFor,
  readPeriod,
} from "@/lib/period";
import { addDays } from "@/lib/time";
import { NORTHLINE, REDCEDAR, seededMonth, SUMMIT, TODAY } from "./activity";

const callOn = (day: string) => ({ at: `${day}T09:00:00` });

describe("periods on offer", () => {
  it("always has 7 and 30 days, even for a shop without a single call", () => {
    expect(periodsFor([], TODAY)).toEqual([7, 30]);
  });

  it("adds 90 days once the history reaches back that far", () => {
    const first = lastDays(90, TODAY).from;
    expect(periodsFor([callOn(addDays(first, 1))], TODAY)).toEqual([7, 30]);
    expect(periodsFor([callOn(first)], TODAY)).toEqual([7, 30, 90]);
  });

  it("opens on 30 days unless a link asks for something on offer", () => {
    expect(readPeriod(null)).toBe(30);
    expect(readPeriod("7")).toBe(7);
    expect(readPeriod("90", [7, 30])).toBe(30);
    for (const junk of ["", "0", "07", "7.0", "-7", "1e1", "thirty", "NaN"]) {
      expect(readPeriod(junk), junk).toBe(30);
    }
  });
});

describe("comparing with the period before", () => {
  it.each([NORTHLINE, SUMMIT, REDCEDAR])("only where $shortName has the days for it", (shop) => {
    const { calls } = seededMonth(shop);
    expect(comparableRange(calls, lastDays(30, TODAY))).toBeNull();
    expect(comparableRange(calls, lastDays(7, TODAY))).toEqual({
      from: "2026-12-05",
      to: "2026-12-11",
    });
  });

  it("counts a range as covered from its very first day", () => {
    const range = { from: "2026-12-05", to: "2026-12-11" };
    expect(coversRange([callOn("2026-12-05")], range)).toBe(true);
    expect(coversRange([callOn("2026-12-06")], range)).toBe(false);
    expect(coversRange([], range)).toBe(false);
  });
});

describe("saying and counting days", () => {
  it("names the year once, unless the ends are in different ones", () => {
    expect(formatRange({ from: "2026-11-19", to: "2026-12-18" })).toBe("Nov 19 to Dec 18, 2026");
    expect(formatRange({ from: "2026-12-13", to: "2027-01-02" })).toBe(
      "Dec 13, 2026 to Jan 2, 2027",
    );
    expect(formatRange({ from: "2026-12-18", to: "2026-12-18" })).toBe("Dec 18, 2026");
  });

  it("lists every day once, over a month's end and a change of clocks", () => {
    const days = daysIn({ from: "2026-10-30", to: "2026-11-03" });
    expect(days).toEqual(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03"]);
    expect(new Set(daysIn(lastDays(90, TODAY))).size).toBe(90);
  });
});
