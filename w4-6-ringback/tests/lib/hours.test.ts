import { describe, expect, it } from "vitest";
import { closedSince, isAfterHours, nextOpening } from "@/lib/hours";
import type { DayHours, WeekHours } from "@/lib/types";

const open: DayHours = { open: true, from: "08:00", to: "18:00" };
const closed: DayHours = { open: false, from: "08:00", to: "18:00" };
const week: WeekHours = [closed, open, open, open, open, open, closed];
const never: WeekHours = [closed, closed, closed, closed, closed, closed, closed];

describe("business hours", () => {
  it("opens on the minute and closes on the minute", () => {
    expect(isAfterHours("2026-12-25T07:59:59", week)).toBe(true);
    expect(isAfterHours("2026-12-25T08:00:00", week)).toBe(false);
    expect(isAfterHours("2026-12-25T17:59:59", week)).toBe(false);
    expect(isAfterHours("2026-12-25T18:00:00", week)).toBe(true);
  });

  it("treats a closed day as after hours all day", () => {
    expect(isAfterHours("2026-12-26T12:00:00", week)).toBe(true);
  });

  it("treats a day that closes before it opens as closed", () => {
    const upsideDown: WeekHours = [
      closed,
      open,
      open,
      open,
      open,
      { ...open, to: "07:00" },
      closed,
    ];
    expect(isAfterHours("2026-12-25T12:00:00", upsideDown)).toBe(true);
  });
});

describe("next opening", () => {
  it("skips the weekend", () => {
    expect(nextOpening("2026-12-25T19:42:10", week)).toBe("2026-12-28T08:00:00");
  });

  it("is this morning before opening time", () => {
    expect(nextOpening("2026-12-24T06:15:00", week)).toBe("2026-12-24T08:00:00");
  });

  it("is null while open, and when the shop never opens", () => {
    expect(nextOpening("2026-12-24T12:00:00", week)).toBeNull();
    expect(nextOpening("2026-12-24T12:00:00", never)).toBeNull();
  });
});

describe("closed since", () => {
  it("finds tonight's closing time", () => {
    expect(closedSince("2026-12-24T19:42:10", week)).toBe("2026-12-24T18:00:00");
  });

  it("reaches back over a weekend", () => {
    expect(closedSince("2026-12-27T10:00:00", week)).toBe("2026-12-25T18:00:00");
  });
});
