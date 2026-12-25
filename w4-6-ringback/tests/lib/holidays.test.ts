import { describe, expect, it } from "vitest";
import { calendarFor, holidayOn, isHolidayAnywhere, upcomingHolidays } from "@/lib/holidays";
import { HOLIDAY_CALENDARS, type HolidayCalendar } from "@/lib/types";

const yearOf = (calendar: HolidayCalendar, year: number) =>
  upcomingHolidays(`${year}-01-01`, calendar)
    .filter(({ day }) => day.startsWith(String(year)))
    .map(({ day, name }) => `${day.slice(5)} ${name}`);

describe("public holidays", () => {
  it("are the ones Ontario sets by law", () => {
    expect(yearOf("ON", 2027)).toEqual([
      "01-01 New Year’s Day",
      "02-15 Family Day",
      "03-26 Good Friday",
      "05-24 Victoria Day",
      "07-01 Canada Day",
      "09-06 Labour Day",
      "10-11 Thanksgiving",
      "12-25 Christmas Day",
      "12-26 Boxing Day",
    ]);
  });

  it("are the ones Alberta sets by law", () => {
    expect(yearOf("AB", 2026)).toEqual([
      "01-01 New Year’s Day",
      "02-16 Family Day",
      "04-03 Good Friday",
      "05-18 Victoria Day",
      "07-01 Canada Day",
      "09-07 Labour Day",
      "10-12 Thanksgiving",
      "11-11 Remembrance Day",
      "12-25 Christmas Day",
    ]);
  });

  it("are the ones British Columbia sets by law", () => {
    expect(yearOf("BC", 2028)).toEqual([
      "01-01 New Year’s Day",
      "02-21 Family Day",
      "04-14 Good Friday",
      "05-22 Victoria Day",
      "07-01 Canada Day",
      "08-07 B.C. Day",
      "09-04 Labour Day",
      "09-30 Truth and Reconciliation Day",
      "10-09 Thanksgiving",
      "11-11 Remembrance Day",
      "12-25 Christmas Day",
    ]);
  });

  it("are the six that trade offices take off in the United States", () => {
    expect(yearOf("US", 2027)).toEqual([
      "01-01 New Year’s Day",
      "05-31 Memorial Day",
      "07-04 Independence Day",
      "09-06 Labor Day",
      "11-25 Thanksgiving",
      "12-25 Christmas Day",
    ]);
  });

  it("put Good Friday where the church does, early and late", () => {
    const goodFridays = {
      2024: "03-29",
      2025: "04-18",
      2030: "04-19",
      2035: "03-23",
      2038: "04-23",
      2049: "04-16",
    };
    for (const [year, day] of Object.entries(goodFridays)) {
      expect(holidayOn(`${year}-${day}`, "CANADA"), year).toBe("Good Friday");
    }
  });

  it("answer for a moment as well as a day, and for nobody who works through them", () => {
    expect(holidayOn("2026-12-25T19:42:10", "ON")).toBe("Christmas Day");
    expect(holidayOn("2026-12-24", "ON")).toBeNull();
    expect(holidayOn("2026-12-25", null)).toBeNull();
    expect(isHolidayAnywhere("2026-09-30")).toBe(true);
    expect(isHolidayAnywhere("2026-09-29")).toBe(false);
  });

  it("run on into the next year, starting today", () => {
    const [first, second, third] = upcomingHolidays("2026-12-25", "ON");
    expect([first?.name, second?.name, third?.day]).toEqual([
      "Christmas Day",
      "Boxing Day",
      "2027-01-01",
    ]);
    for (const calendar of HOLIDAY_CALENDARS) {
      expect(upcomingHolidays("2026-12-31", calendar).length).toBeGreaterThan(4);
    }
  });

  it("follow the shop’s province or state", () => {
    expect(["ON", "ab", " BC "].map(calendarFor)).toEqual(["ON", "AB", "BC"]);
    expect(["QC", "NS", "NL", "MB"].map(calendarFor)).toEqual([
      "CANADA",
      "CANADA",
      "CANADA",
      "CANADA",
    ]);
    expect(["NY", "TX", "NC", "ND", "NV"].map(calendarFor)).toEqual(["US", "US", "US", "US", "US"]);
  });
});
