import { describe, expect, it } from "vitest";
import {
  afterHoursWorth,
  binName,
  binTick,
  columnTick,
  missedSentence,
  spanName,
  speedGuides,
  speedSentence,
} from "@/features/revenue/words";
import { lastDays, summarize } from "@/lib/metrics";
import { missedOverTime } from "@/lib/trends";

const over = (days: number) => missedOverTime([], lastDays(days, "2026-12-25"));
const ticks = (days: number) => {
  const time = over(days);
  return time.spans.flatMap((_, index) => columnTick(time, index) ?? []);
};

describe("under the columns", () => {
  it("names every day of a week, the Mondays of a month and every third week of a quarter", () => {
    expect(ticks(7)).toEqual([
      "Sat 19",
      "Sun 20",
      "Mon 21",
      "Tue 22",
      "Wed 23",
      "Thu 24",
      "Fri 25",
    ]);
    expect(ticks(30)).toEqual(["Nov 30", "Dec 7", "Dec 14", "Dec 21"]);
    expect(ticks(90)).toEqual(["Sep 27", "Oct 12", "Nov 2", "Nov 23", "Dec 14"]);
  });

  it("names a day in full for a tooltip, and a week by its ends", () => {
    const day = { from: "2026-12-25", to: "2026-12-25" };
    expect(spanName(day)).toBe("Fri Dec 25");
    expect(spanName(day, "long")).toBe("Friday, December 25");
    expect(spanName({ from: "2026-12-14", to: "2026-12-20" }, "long")).toBe(
      "Dec 14 to Dec 20, 2026",
    );
  });
});

describe("under the bins", () => {
  const second = (from: number) => ({ from, to: from, calls: 1 });

  it("says single seconds, stretches and the open end", () => {
    expect(
      [second(7), { from: 5, to: 9, calls: 1 }, { from: 20, to: null, calls: 1 }].map(binName),
    ).toEqual(["7", "5 to 9", "20 or more"]);
  });

  it("leaves out names that would not fit, never the last", () => {
    const few = [5, 6, 7].map(second);
    expect(few.map((_, index) => binTick(few, index))).toEqual(["5", "6", "7"]);
    const many = [
      ...Array.from({ length: 16 }, (_, i) => second(4 + i)),
      { from: 20, to: null, calls: 2 },
    ];
    const shown = many.map((_, index) => binTick(many, index));
    expect(shown.at(-1)).toBe("20+");
    expect(shown.filter(Boolean).length).toBeLessThan(many.length);
  });
});

describe("how fast the texts went out", () => {
  const second = (from: number) => ({ from, to: from, calls: 1 });
  const bins = [7, 8, 9].map(second);
  const said = (half: number, most: number, slowest: number) => {
    const speed = { half, most, slowest };
    return [speedSentence(speed), ...speedGuides(speed, bins).map((guide) => guide.words)];
  };

  it("names the median, the point nine in ten are under, and the slowest", () => {
    expect(said(8, 14, 48)).toEqual([
      "Half within 8 seconds, 9 in 10 within 14, the slowest after 48.",
      "Half within 8 s",
      "9 in 10 within 14 s",
    ]);
  });

  it("says nothing twice when there are few texts or they all took the same time", () => {
    expect(said(7, 9, 9)).toEqual(["Half within 7 seconds, all within 9.", "Half within 7 s"]);
    expect(said(8, 8, 9)).toEqual([
      "9 in 10 within 8 seconds, the slowest after 9.",
      "9 in 10 within 8 s",
    ]);
    expect(said(1, 1, 1)).toEqual(["All within 1 second."]);
  });
});

describe("how many calls were missed", () => {
  const say = (missed: number, afterHours: number) =>
    missedSentence({ ...summarize([]), missed, afterHours });

  it("fits any split, and a single call", () => {
    expect(say(67, 41)).toBe("67 calls, 41 of them after hours.");
    expect(say(5, 5)).toBe("5 calls, all of them after hours.");
    expect(say(5, 0)).toBe("5 calls, none of them after hours.");
    expect(say(1, 1)).toBe("1 call, after hours.");
    expect(say(1, 0)).toBe("1 call, during business hours.");
  });
});

describe("what after-hours calls were worth", () => {
  const part = (missed: number, booked: number, revenue: number) => ({
    ...summarize([]),
    missed,
    booked,
    revenue,
  });

  it("never claims more than there is", () => {
    const say = (afterHours: ReturnType<typeof part>, businessHours: ReturnType<typeof part>) =>
      afterHoursWorth({ afterHours, businessHours });
    expect(say(part(41, 19, 13_260), part(26, 12, 3_915))).toBe(
      "They brought back $13,260 of the $17,175.",
    );
    expect(say(part(4, 0, 0), part(9, 5, 2_685))).toBe(
      "None of them has turned into a booked job yet.",
    );
    expect(say(part(0, 0, 0), part(9, 5, 2_685))).toBe(
      "Every missed call came in while the shop was open.",
    );
    expect(say(part(5, 2, 900), part(0, 0, 0))).toBe("They brought back all of the $900.");
  });
});
