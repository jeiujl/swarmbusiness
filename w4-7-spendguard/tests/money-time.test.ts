import { describe, expect, it } from "vitest";
import { COMPANY, DEMO_NOW } from "@/lib/data/company";
import { formatChange, formatCompact, formatDollars, formatMoney, formatPercent, toUsdCents } from "@/lib/money";
import {
  daysInMonth, formatAgo, formatDate, formatMonthKey, formatSheetTime, formatStamp, formatTime, formatWeekday, fromLocal,
  keepDatesWhole, localParts,
} from "@/lib/time";

describe("money", () => {
  it("formats cents without float drift", () => {
    expect(formatMoney(480_000)).toBe("$4,800.00");
    expect(formatMoney(125_000, "EUR")).toBe("€1,250.00");
    expect(formatMoney(9_000, "CAD")).toBe("CA$90.00");
    expect(formatDollars(500_000)).toBe("$5,000");
    expect(formatDollars(499_950)).toBe("$4,999.50");
    expect(formatChange(120_000)).toBe("+$1,200.00");
    expect(formatChange(-30_000)).toBe("-$300.00");
    expect(formatChange(0)).toBe("$0.00");
  });

  it("compacts only where asked", () => {
    expect(formatCompact(480_000)).toBe("$4.8K");
    expect(formatCompact(2_000_000)).toBe("$20K");
    expect(formatCompact(124_000_000)).toBe("$1.24M");
    expect(formatCompact(4_000)).toBe("$40");
    expect(formatPercent(62)).toBe("62%");
    expect(formatPercent(100)).toBe("100%");
    expect(formatPercent(12.5, 1)).toBe("12.5%");
    expect(formatPercent(12, 1)).toBe("12%");
    expect(formatPercent(-0.3)).toBe("0%");
    expect(formatPercent(-3.2)).toBe("-3%");
  });

  it("converts to whole USD cents", () => {
    expect(toUsdCents(125_000, "EUR", COMPANY)).toBe(135_000);
    expect(toUsdCents(480_000, "USD", COMPANY)).toBe(480_000);
    expect(Number.isInteger(toUsdCents(33_333, "GBP", COMPANY))).toBe(true);
  });
});

describe("company time", () => {
  it("opens the demo on a Thursday morning in New York", () => {
    expect(DEMO_NOW).toBe("2026-12-17T15:40:00.000Z");
    expect(localParts(DEMO_NOW)).toMatchObject({ weekday: 4, hour: 10, minute: 40, dayKey: "2026-12-17", monthKey: "2026-12" });
    expect(formatStamp(DEMO_NOW)).toBe("Dec 17, 2026, 10:40 AM ET");
    expect(formatWeekday(DEMO_NOW)).toBe("Thu, Dec 17");
    expect(formatSheetTime(DEMO_NOW)).toBe("2026-12-17 10:40:00");
  });

  it("honors daylight saving on both sides of the change", () => {
    expect(fromLocal("2026-10-31 09:00")).toBe("2026-10-31T13:00:00.000Z");
    expect(fromLocal("2026-11-02 09:00")).toBe("2026-11-02T14:00:00.000Z");
    expect(localParts(fromLocal("2026-07-01 00:00")).monthKey).toBe("2026-07");
    expect(localParts(fromLocal("2026-11-30 23:59")).monthKey).toBe("2026-11");
  });

  it("reads midnight and noon correctly", () => {
    expect(formatTime(fromLocal("2026-12-16 00:05"))).toBe("12:05 AM");
    expect(formatTime(fromLocal("2026-12-16 12:00"))).toBe("12:00 PM");
    expect(formatTime(fromLocal("2026-12-16 02:14"), true)).toBe("2:14:00 AM");
  });

  it("describes dates and ages", () => {
    expect(formatDate(DEMO_NOW)).toBe("Dec 17, 2026");
    expect(formatMonthKey("2026-12")).toBe("December 2026");
    expect(formatMonthKey("2026-12", false)).toBe("December");
    expect(daysInMonth("2026-12")).toBe(31);
    expect(daysInMonth("2026-02")).toBe(28);
    expect(formatAgo(fromLocal("2026-12-14 10:12"), DEMO_NOW)).toBe("3 days ago");
    expect(formatAgo(fromLocal("2026-12-17 10:39"), DEMO_NOW)).toBe("1 minute ago");
    expect(formatAgo(DEMO_NOW, DEMO_NOW)).toBe("just now");
  });

  it("keeps dates and times on one line, and nothing else", () => {
    expect(keepDatesWhole("Bought on Dec 14, at 9:05 AM, for 14 days.")).toBe(
      "Bought on Dec\u00a014, at 9:05\u00a0AM, for 14 days.",
    );
    expect(keepDatesWhole("May I have 10 seats?")).toBe("May I have 10 seats?");
  });
});
