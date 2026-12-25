import { describe, expect, it } from "vitest";
import { closedSince, hoursOn, isAfterHours, nextOpening } from "@/lib/hours";
import type { DayHours, OpeningTimes } from "@/lib/types";

const open: DayHours = { open: true, from: "08:00", to: "18:00" };
const closed: DayHours = { open: false, from: "08:00", to: "18:00" };
const week: OpeningTimes = {
  hours: [closed, open, open, open, open, open, closed],
  holidays: null,
};
const never: OpeningTimes = {
  hours: [closed, closed, closed, closed, closed, closed, closed],
  holidays: null,
};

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
    const upsideDown: OpeningTimes = {
      hours: [closed, open, open, open, open, { ...open, to: "07:00" }, closed],
      holidays: null,
    };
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

describe("public holidays", () => {
  // Christmas is a Friday, so in Ontario the office shuts on Thursday evening and opens on Monday.
  const ontario: OpeningTimes = { ...week, holidays: "ON" };

  it("closes the office all day", () => {
    expect(isAfterHours("2026-12-25T12:00:00", ontario)).toBe(true);
    expect(isAfterHours("2026-12-24T12:00:00", ontario)).toBe(false);
    expect(hoursOn("2026-12-25", ontario)).toBeNull();
    expect(hoursOn("2026-12-24T12:00:00", ontario)).toEqual(open);
  });

  it("is no different for a shop that works through them", () => {
    expect(isAfterHours("2026-12-25T12:00:00", week)).toBe(false);
  });

  it("pushes the next opening back and leaves the last closing where it was", () => {
    expect(nextOpening("2026-12-24T19:42:10", ontario)).toBe("2026-12-28T08:00:00");
    expect(closedSince("2026-12-25T10:00:00", ontario)).toBe("2026-12-24T18:00:00");
  });

  it("finds the next opening of a shop that loses its only day two weeks running", () => {
    const fridays: OpeningTimes = {
      hours: [closed, closed, closed, closed, closed, open, closed],
      holidays: "ON",
    };
    expect(nextOpening("2026-12-18T19:00:00", fridays)).toBe("2027-01-08T08:00:00");
    expect(closedSince("2027-01-07T19:00:00", fridays)).toBe("2026-12-18T18:00:00");
  });
});
