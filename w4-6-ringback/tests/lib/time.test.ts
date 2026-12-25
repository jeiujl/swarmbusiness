import { describe, expect, it } from "vitest";
import {
  addDays,
  addMinutes,
  daysBetween,
  formatDayTime,
  formatSlot,
  formatSpan,
  formatTime,
  formatTimeSeconds,
  getDemoDay,
  getDemoNow,
  isWeekend,
} from "@/lib/time";

describe("demo day", () => {
  it("is today on a weekday", () => {
    expect(getDemoDay(new Date(2026, 11, 25, 9, 0))).toBe("2026-12-25");
  });

  it("falls back to Friday on a weekend", () => {
    expect(getDemoDay(new Date(2026, 11, 26, 9, 0))).toBe("2026-12-25");
    expect(getDemoDay(new Date(2026, 11, 27, 23, 59))).toBe("2026-12-25");
  });

  it("rests at 7:42 PM", () => {
    expect(formatTime(getDemoNow(new Date(2026, 11, 25)))).toBe("7:42 PM");
  });
});

describe("calendar arithmetic", () => {
  it("crosses months, years and daylight-saving changes without drifting", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(daysBetween("2026-03-01", "2026-04-01")).toBe(31);
    expect(daysBetween("2026-10-25", "2026-11-05")).toBe(11);
  });

  it("knows weekends from the calendar day alone", () => {
    expect(isWeekend("2026-12-26")).toBe(true);
    expect(isWeekend("2026-12-25")).toBe(false);
  });

  it("rolls minutes over midnight", () => {
    expect(addMinutes("2026-12-25T23:50:00", 20)).toBe("2026-12-26T00:10:00");
  });
});

describe("wording", () => {
  const evening = "2026-12-25T19:42:10";

  it("prints clock times the way a shop writes them", () => {
    expect(formatTime(evening)).toBe("7:42 PM");
    expect(formatTimeSeconds(evening)).toBe("7:42:10 PM");
    expect(formatTime("2026-12-25T00:05:00")).toBe("12:05 AM");
    expect(formatTime("2026-12-25T12:00:00")).toBe("12:00 PM");
    expect(formatDayTime(evening)).toBe("Fri Dec 25 7:42 PM");
  });

  it("says arrival times relative to the conversation", () => {
    expect(formatSlot("2026-12-25T20:30:00", evening)).toBe("8:30 PM tonight");
    expect(formatSlot("2026-12-25T15:30:00", "2026-12-25T11:05:00")).toBe("3:30 PM today");
    expect(formatSlot("2026-12-26T00:30:00", evening)).toBe("12:30 AM tonight");
    expect(formatSlot("2026-12-26T08:00:00", evening)).toBe("8:00 AM tomorrow");
    expect(formatSlot("2026-12-28T10:00:00", evening)).toBe("10:00 AM Monday");
    expect(formatSlot("2027-01-04T09:00:00", evening)).toBe("9:00 AM Mon Jan 4");
  });

  it("shortens spans", () => {
    expect(formatSpan(8)).toBe("8\u00A0s");
    expect(formatSpan(46 * 60)).toBe("46\u00A0m");
    expect(formatSpan(12 * 3600 + 18 * 60)).toBe("12\u00A0h\u00A018\u00A0m");
    expect(formatSpan(3600)).toBe("1\u00A0h");
  });
});
