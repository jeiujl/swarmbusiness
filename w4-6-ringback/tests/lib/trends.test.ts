import { describe, expect, it } from "vitest";
import { SHOPS } from "@/data/shops";
import { callsInRange, lastDays, summarize } from "@/lib/metrics";
import {
  busiestTime,
  formatHour,
  missedByWeekHour,
  missedCallEndings,
  missedOverTime,
  placeInBins,
  recoveryFunnel,
  revenueByKind,
  splitByHours,
  textBackBins,
  textBackSpeed,
} from "@/lib/trends";
import type { DayHours, ResolvedCall, WeekHours } from "@/lib/types";
import { manyCalls, NORTHLINE, resolvedCall, seededMonth, TODAY } from "./activity";

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const everyDay = (day: DayHours): WeekHours => [day, day, day, day, day, day, day];
const OPEN = everyDay({ open: true, from: "08:00", to: "18:00" });

const periods = SHOPS.flatMap((shop) =>
  [7, 30].map((days) => ({ shop, days, name: shop.shortName })),
);

describe.each(periods)("$name over $days days", ({ shop, days }) => {
  const range = lastDays(days, TODAY);
  const calls = callsInRange(seededMonth(shop).calls, range);
  const metrics = summarize(calls);

  it("counts the lamps of the track from the headline numbers", () => {
    const { counts, notes } = recoveryFunnel(metrics);
    expect(counts).toEqual({
      missed: metrics.missed,
      texted: metrics.textedBack,
      replied: metrics.missed - metrics.noReply,
      qualified: metrics.conversations,
      resolved: metrics.booked,
    });
    const order = [counts.missed, counts.texted, counts.replied, counts.qualified, counts.resolved];
    expect(order).toEqual([...order].sort((a, b) => b - a));
    // A note is there exactly when somebody dropped out, and never claims an empty number.
    expect(Object.values(notes).join(" ")).not.toMatch(/\b0\b/);
    expect(notes.texted === undefined).toBe(counts.missed === counts.texted);
  });

  it("has every day of the period, and they add up", () => {
    const { by, spans } = missedOverTime(calls, range);
    expect(by).toBe("day");
    expect(spans).toHaveLength(days);
    expect(spans.at(-1)?.range).toEqual({ from: TODAY, to: TODAY });
    expect(sum(spans.map((span) => span.missed))).toBe(metrics.missed);
    expect(sum(spans.map((span) => span.afterHours))).toBe(metrics.afterHours);
    expect(sum(spans.map((span) => span.businessHours))).toBe(metrics.missed - metrics.afterHours);
  });

  it("splits every figure into after hours and business hours without a remainder", () => {
    const { afterHours, businessHours } = splitByHours(calls);
    expect(afterHours.missed).toBe(metrics.afterHours);
    expect(afterHours.revenue).toBe(metrics.afterHoursRevenue);
    for (const figure of ["missed", "conversations", "booked", "revenue"] as const) {
      expect(afterHours[figure] + businessHours[figure], figure).toBe(metrics[figure]);
    }
  });

  it("puts every missed call into one cell of the week", () => {
    const { hours, days: week, peak } = missedByWeekHour(calls, OPEN);
    const cells = week.flatMap((day) => day.cells);
    expect(sum(cells.map((cell) => cell.missed))).toBe(metrics.missed);
    expect(cells).toHaveLength(7 * hours.length);
    expect(peak?.missed).toBe(Math.max(...cells.map((cell) => cell.missed)));
  });

  it("puts every text into one bin of the histogram, about one second wide", () => {
    const bins = textBackBins(calls);
    expect(sum(bins.map((bin) => bin.calls))).toBe(metrics.textedBack);
    expect(bins[0]?.from).toBe(bins[0]?.to);
    expect(bins.length).toBeLessThanOrEqual(17);
    // The slowest tenth starts before the last bin does, or the line for it would mean nothing.
    expect(placeInBins(bins, metrics.p90TextBackSec ?? 0)).toBeLessThan(bins.length - 1);
  });

  it("ranks the kinds of job, and they come to the headline", () => {
    const kinds = revenueByKind(calls);
    expect(sum(kinds.map((kind) => kind.revenue))).toBe(metrics.revenue);
    expect(sum(kinds.map((kind) => kind.jobs))).toBe(metrics.booked);
    expect(sum(kinds.map((kind) => kind.share))).toBeCloseTo(1, 10);
    const ranked = kinds.map((kind) => kind.revenue);
    expect(ranked).toEqual([...ranked].sort((a, b) => b - a));
  });

  it("gives every missed call one ending", () => {
    const endings = missedCallEndings(metrics);
    expect(sum(endings.map((ending) => ending.calls))).toBe(metrics.missed);
    expect(sum(endings.map((ending) => ending.share))).toBeCloseTo(1, 10);
    expect(endings[0]).toMatchObject({ id: "booked", calls: metrics.booked });
  });
});

describe("callers somebody rang back", () => {
  const calls = [
    resolvedCall({ job: {} }),
    // Neither of these ever wrote a word, so no lamp past "Texted" lights for them.
    resolvedCall({ call: { replied: false }, job: { source: "by_hand" } }),
    resolvedCall({
      call: { replied: false, textBackSec: null },
      job: { source: "by_hand", status: "needs_callback" },
    }),
  ];
  const metrics = summarize(calls);

  it("do not count as replies", () => {
    const { counts, notes } = recoveryFunnel(metrics);
    expect(counts).toMatchObject({ missed: 3, texted: 2, replied: 1, qualified: 1 });
    expect(notes.texted).toBe("1 could not be texted");
    expect(notes.replied).toBe("1 never wrote back");
  });

  it("are an ending of their own", () => {
    const endings = missedCallEndings(metrics);
    expect(endings.find(({ id }) => id === "by_phone")).toMatchObject({ calls: 2 });
    expect(sum(endings.map((ending) => ending.calls))).toBe(3);
  });
});

describe("a period with nothing in it", () => {
  const nothing: ResolvedCall[] = [];

  it("has no peaks, no bins and no endings", () => {
    expect(busiestTime(nothing)).toBeNull();
    expect(textBackBins(nothing)).toEqual([]);
    expect(revenueByKind(nothing)).toEqual([]);
    expect(missedCallEndings(summarize(nothing))).toEqual([]);
    expect(recoveryFunnel(summarize(nothing)).notes).toEqual({});
  });

  it("still has its days, and the shop's hours", () => {
    const { spans } = missedOverTime(nothing, lastDays(7, TODAY));
    expect(spans.map((span) => span.missed)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    const { hours, peak } = missedByWeekHour(nothing, OPEN);
    expect([hours[0], hours.at(-1)]).toEqual([8, 17]);
    expect(peak).toBeNull();
  });
});

describe("only missed calls count", () => {
  it("leaves out calls that were answered, and spam", () => {
    const calls = [
      resolvedCall({ call: { disposition: "answered", result: "answered", textBackSec: null } }),
      resolvedCall({ call: { disposition: "spam", result: "screened", textBackSec: null } }),
      resolvedCall({ call: { disposition: "voicemail" } }),
    ];
    const range = { from: "2026-12-16", to: "2026-12-16" };
    expect(missedOverTime(calls, range).spans[0]?.missed).toBe(1);
    expect(textBackBins(calls)).toEqual([{ from: 8, to: 8, calls: 1 }]);
    expect(
      sum(missedByWeekHour(calls, OPEN).days.flatMap((day) => day.cells.map((c) => c.missed))),
    ).toBe(1);
  });
});

describe("a long period", () => {
  it("is drawn week by week from Monday, cut off at both ends", () => {
    const range = lastDays(90, TODAY);
    const calls = manyCalls(400, (index) => ({
      at: `${index % 2 ? "2026-12" : "2026-11"}-${String((index % 18) + 1).padStart(2, "0")}T10:00:00`,
    }));
    const { by, spans } = missedOverTime(calls, range);
    expect(by).toBe("week");
    expect(spans[0]?.range.from).toBe(range.from);
    expect(spans.at(-1)?.range.to).toBe(range.to);
    expect(
      spans.slice(1).every((span) => new Date(`${span.range.from}T12:00:00`).getDay() === 1),
    ).toBe(true);
    expect(sum(spans.map((span) => span.missed))).toBe(400);
  });
});

describe("the week", () => {
  it("runs from Monday to Sunday and shows half hours of opening as they are", () => {
    const week = everyDay({ open: true, from: "07:30", to: "17:30" });
    week[0] = { open: false, from: "07:30", to: "17:30" };
    const { hours, days } = missedByWeekHour([], week);
    expect(days.map((day) => day.weekday)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(days[0]?.open).toEqual({ from: 7.5, to: 17.5 });
    expect(days[6]?.open).toBeNull();
    expect([hours[0], hours.at(-1)]).toEqual([7, 17]);
  });

  it("reaches as far as a call at any hour of the day", () => {
    const calls = ["00:10", "23:55"].map((clock) => resolvedCall({ at: `2026-12-17T${clock}:00` }));
    const { hours, days } = missedByWeekHour(calls, OPEN);
    expect(hours).toHaveLength(24);
    const thursday = days.find((day) => day.weekday === 4);
    expect([thursday?.cells[0]?.missed, thursday?.cells[23]?.missed]).toEqual([1, 1]);
  });

  it("says hours the way people do", () => {
    expect([0, 7, 12, 18, 24].map(formatHour)).toEqual(["12 AM", "7 AM", "12 PM", "6 PM", "12 AM"]);
  });
});

describe("the busiest time", () => {
  it("is the stretch with the most calls, whatever the weekday", () => {
    const calls = ["22T18:05", "23T19:59", "24T18:30", "24T09:00", "25T20:00"].map((at) =>
      resolvedCall({ at: `2026-12-${at}:00` }),
    );
    expect(busiestTime(calls)).toEqual({ from: 18, to: 20, missed: 3, share: 0.6 });
  });

  it("does not make a pattern out of single calls", () => {
    expect(busiestTime([resolvedCall()])).toBeNull();
    const apart = ["22T08:00", "23T12:00"].map((at) => resolvedCall({ at: `2026-12-${at}:00` }));
    expect(busiestTime(apart)).toBeNull();
  });
});

describe("the histogram", () => {
  const texts = (seconds: number[]) =>
    seconds.map((textBackSec) => resolvedCall({ call: { textBackSec } }));

  it("keeps one straggler from squeezing everything else together", () => {
    const bins = textBackBins(texts([...Array.from({ length: 20 }, (_, i) => 6 + (i % 4)), 480]));
    expect(bins[0]).toEqual({ from: 6, to: 6, calls: 5 });
    expect(bins.at(-1)).toEqual({ from: 20, to: null, calls: 1 });
  });

  it("widens its bins for slow shops and still holds everybody", () => {
    const bins = textBackBins(texts(Array.from({ length: 100 }, (_, index) => 5 + index * 3)));
    expect(bins.length).toBeLessThanOrEqual(17);
    expect(sum(bins.map((bin) => bin.calls))).toBe(100);
    const widths = bins.flatMap((bin) => (bin.to === null ? [] : [bin.to - bin.from + 1]));
    expect(new Set(widths).size).toBe(1);
  });

  it("has a single bin when every text took the same time", () => {
    expect(textBackBins(texts([8, 8, 8]))).toEqual([{ from: 8, to: 8, calls: 3 }]);
  });

  it("is summed up by its middle, by nine in ten and by the slowest", () => {
    expect(textBackSpeed(texts([9, 7, 12]))).toEqual({ half: 9, most: 12, slowest: 12 });
    expect(textBackSpeed(texts([...Array.from({ length: 19 }, () => 8), 40]))).toEqual({
      half: 8,
      most: 8,
      slowest: 40,
    });
    expect(textBackSpeed([])).toBeNull();
  });

  it("puts a line for `within n seconds` at the end of that second", () => {
    const bins = [5, 6, 7, 8].map((second) => ({ from: second, to: second, calls: 1 }));
    expect(placeInBins(bins, 5)).toBe(1);
    expect(placeInBins(bins, 8)).toBe(4);
    const wide = [
      { from: 0, to: 9, calls: 1 },
      { from: 10, to: null, calls: 1 },
    ];
    expect(placeInBins(wide, 4)).toBe(0.5);
    expect(placeInBins(wide, 60)).toBe(1.5);
  });
});

describe("prices and visits", () => {
  it("shows a price of nothing as nothing, and does not divide by it", () => {
    const free = [resolvedCall({ job: { valueOverride: 0 } })];
    expect(revenueByKind(free)).toMatchObject([{ jobs: 1, revenue: 0, share: 0 }]);
  });

  it("keeps moved visits out of the money, and remembers how many there were", () => {
    const calls = [
      resolvedCall({ job: { valueOverride: 300 } }),
      resolvedCall({ job: { valueOverride: 500, rescheduled: true } }),
    ];
    expect(revenueByKind(calls)).toMatchObject([{ jobs: 1, revenue: 300, moved: 1 }]);
    const endings = missedCallEndings(summarize(calls));
    expect(endings.map(({ id, outcome, calls: many }) => [id, outcome, many])).toEqual([
      ["booked", "booked", 1],
      ["moved", "booked", 1],
    ]);
  });

  it("uses the names on Settings, not ids", () => {
    const labels = revenueByKind(seededMonth(NORTHLINE).calls).map((kind) => kind.label);
    expect(labels).toContain("Water heater failure");
    expect(labels.join()).not.toMatch(/_/);
  });
});
