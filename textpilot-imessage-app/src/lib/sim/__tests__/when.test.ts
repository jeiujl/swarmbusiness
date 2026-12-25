import { describe, expect, it } from "vitest";
import { addDays, addMonths, at, dayDiff, FALLBACK_BASE, fmtRange, fmtSpoken, fmtTime, nextOccurrence, ordinal, sayDay, sayDuration, weekday } from "../clock";
import { parseParty, parseWhen } from "../when";
import { WEEK } from "./helpers";

// Wednesday 14 January 2026, 9:41 AM
const now = FALLBACK_BASE;
const day = (n: number, h: number, m = 0) => at(addDays(now, n), h, m);
const atOf = (s: string) => parseWhen(s, now).at;

describe("parseWhen", () => {
  it.each<[string, number]>([
    ["at 5", day(0, 17)],
    ["at 9", day(0, 21)], // 9 AM has gone
    ["at 11", day(0, 11)],
    ["at 5:30pm", day(0, 17, 30)],
    ["at noon", day(0, 12)],
    ["tonight at 8", day(0, 20)],
    ["tomorrow at 9", day(1, 9)],
    ["tomorrow morning", day(1, 9)],
    ["tomorrow at noon", day(1, 12)],
    ["friday at 7pm", day(2, 19)],
    ["saturday at 11", day(3, 11)],
    ["in 20 minutes", now + 20 * 60_000],
    ["in half an hour", now + 30 * 60_000],
    ["in an hour and a half", now + 90 * 60_000],
    ["in 90 seconds", now + 90_000],
    ["on march 3 at 10am", at(Date.UTC(2026, 2, 3), 10)],
  ])("reads %s", (text, expected) => {
    expect(atOf(text)).toBe(expected);
  });

  it("keeps the words around the date", () => {
    expect(parseWhen("to call the bank tomorrow at 3pm about the card", now).rest).toBe("to call the bank about the card");
    expect(parseWhen("pay rent on the 1st of every month", now).rest).toBe("pay rent");
  });

  it("reads repeats", () => {
    expect(parseWhen("every friday at 4pm", now)).toMatchObject({ repeat: "weekly", at: day(2, 16) });
    expect(parseWhen("every weekday at 7", now, { meal: "breakfast" })).toMatchObject({ repeat: "weekdays" });
    expect(parseWhen("every day at 8am", now)).toMatchObject({ repeat: "daily", at: day(1, 8) });
  });

  it("finds the coming Friday whatever day it is", () => {
    for (const base of WEEK) {
      const found = parseWhen("Friday", base).day!;
      expect(weekday(found)).toBe(5);
      expect(dayDiff(found, base)).toBeGreaterThanOrEqual(0);
      expect(dayDiff(found, base)).toBeLessThan(7);
    }
  });

  it("does not invent a time for dates that don't exist", () => {
    expect(parseWhen("on feb 30 at 9am", now).day).not.toBe(Date.UTC(2026, 1, 30));
    expect(parseWhen("at 25:00", now).explicitTime).toBe(false);
  });

  it("leaves ordinary sentences alone", () => {
    for (const s of ["I may be late", "the sun is out", "second opinion", "march in the parade", "sat on my glasses"]) {
      const w = parseWhen(s, now);
      expect(w.at, s).toBeUndefined();
      expect(w.day, s).toBeUndefined();
    }
  });
});

describe("parseParty", () => {
  it.each<[string, number | undefined]>([
    ["Book dinner for 4 Friday", 4],
    ["table for two at 7", 2],
    ["dinner for 6 people", 6],
    ["party of 12", 12],
    ["dinner at 7 for 3", 3],
    ["dinner for 7pm", undefined],
    ["book dinner", undefined],
    ["dinner with jake", 2],
    ["dinner with jake and sam", 3],
    ["date night", 2],
  ])("%s", (text, n) => {
    expect(parseParty(text)).toBe(n);
  });
});

describe("clock", () => {
  it("formats times the way people read them", () => {
    expect(fmtTime(at(now, 19, 30))).toBe("7:30 PM");
    expect(fmtTime(at(now, 0, 5))).toBe("12:05 AM");
    expect(fmtTime(at(now, 12), "short")).toBe("noon");
    expect(fmtTime(at(now, 17), "short")).toBe("5 PM");
    expect(fmtSpoken(at(now, 19))).toBe("7");
    expect(fmtRange(at(now, 15), at(now, 15, 30))).toBe("3:00 – 3:30 PM");
    expect(fmtRange(at(now, 11, 30), at(now, 12, 15))).toBe("11:30 AM – 12:15 PM");
  });

  it("names days relative to today", () => {
    expect(sayDay(at(now, 10), now)).toBe("today");
    expect(sayDay(at(now, 19), now)).toBe("tonight");
    expect(sayDay(day(1, 9), now)).toBe("tomorrow");
    expect(sayDay(day(2, 9), now)).toBe("Friday");
    expect(sayDay(day(12, 9), now)).toBe("Monday, January 26");
  });

  it("clamps month ends", () => {
    expect(addMonths(Date.UTC(2026, 0, 31), 1)).toBe(Date.UTC(2026, 1, 28));
    expect(addMonths(Date.UTC(2028, 0, 31), 1)).toBe(Date.UTC(2028, 1, 29));
    expect(addMonths(Date.UTC(2026, 11, 15), 1)).toBe(Date.UTC(2027, 0, 15));
  });

  it("rolls repeats forward past now", () => {
    expect(nextOccurrence(day(0, 8), "daily", now)).toBe(day(1, 8));
    expect(nextOccurrence(day(-7, 20), "weekly", now)).toBe(day(0, 20));
    const fri = day(2, 7);
    expect(weekday(nextOccurrence(fri, "weekdays", fri))).toBe(1);
  });

  it("says durations and ordinals", () => {
    expect(sayDuration(60_000)).toBe("1 minute");
    expect(sayDuration(95 * 60_000)).toBe("1 hour 35 minutes");
    expect(sayDuration(3 * 86_400_000)).toBe("3 days");
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st"]);
  });
});
