import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { callsInRange, lastDays, summarize } from "@/lib/metrics";
import { buildReport } from "@/lib/report";
import type { DateRange, OpeningTimes, ResolvedCall, ShopSettings, WeekHours } from "@/lib/types";
import { manyCalls, NORTHLINE, resolvedCall, seededMonth, TODAY } from "./activity";

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const settings = defaultSettings(NORTHLINE);

const report = (
  calls: readonly ResolvedCall[],
  over: Partial<{ range: DateRange; opening: OpeningTimes }> = {},
) =>
  buildReport({
    shop: NORTHLINE,
    opening: settings,
    calls,
    range: lastDays(30, TODAY),
    preparedOn: TODAY,
    ...over,
  });

const everyCase = SHOPS.flatMap((shop) =>
  [7, 30].map((days) => ({ shop, days, name: shop.shortName })),
);

describe.each(everyCase)("$name over $days days", ({ shop, days }) => {
  const { calls } = seededMonth(shop);
  const range = lastDays(days, TODAY);
  const opening = defaultSettings(shop);
  const built = buildReport({ shop, opening, calls, range, preparedOn: TODAY });
  const metrics = summarize(callsInRange(calls, range));

  it("agrees with summarize() to the dollar", () => {
    expect(built.metrics).toEqual(metrics);
    expect(built.total).toBe(metrics.revenue);
    expect(sum(built.jobs.map((job) => job.value))).toBe(built.total);
    expect(built.jobs).toHaveLength(metrics.booked);
    const quotes = built.open.filter((job) => job.status === "quote_sent");
    expect(sum(quotes.map((job) => job.value))).toBe(metrics.quotedValue);
    expect(built.open).toHaveLength(metrics.quoted + metrics.callbacks);
    expect(sum(built.missedOverTime.spans.map((span) => span.missed))).toBe(metrics.missed);
  });

  it("lists each job once, oldest first, with nothing left blank", () => {
    const all = [...built.jobs, ...built.open];
    expect(new Set(all.map((job) => job.id)).size).toBe(all.length);
    const dates = built.jobs.map((job) => job.day);
    expect(dates).toEqual([...dates].sort());
    for (const job of all) {
      expect(job.day >= range.from && job.day <= range.to, job.id).toBe(true);
      for (const text of [job.id, job.date, job.customer, job.area, job.kind, job.tech]) {
        expect(text.trim()).not.toBe("");
        expect(text).not.toMatch(/undefined|null|NaN/);
      }
    }
  });

  it("reads like sentences somebody would say", () => {
    const text = JSON.stringify(built);
    expect(text).not.toMatch(/undefined|NaN|Infinity|\$-|—|·/);
    expect(built.findings).toHaveLength(3);
    for (const line of [built.headline, ...built.findings, ...built.counting.notes, built.foot]) {
      expect(line).toMatch(/^[A-Z0-9].+\.$/);
      expect(line).not.toMatch(/\b1 (jobs|calls|quotes|callbacks|seconds)\b/);
    }
  });
});

describe("Northline's month", () => {
  const built = report(seededMonth(NORTHLINE).calls);

  it("says what it came to, and where and when", () => {
    expect(built.headline).toBe(
      "31 of the 67 calls Northline missed became booked jobs, worth an estimated $17,175.",
    );
    expect(built.shop).toEqual({
      name: "Northline Plumbing & Drain",
      shortName: "Northline",
      place: "Toronto, ON",
    });
    expect(built.period).toMatchObject({ days: 30, label: "Nov 19 to Dec 18, 2026" });
    expect(built.preparedOn).toBe("Dec 18, 2026");
    expect(built.fileName).toBe(
      "ringback-northline-recovered-revenue-report-2026-11-19-to-2026-12-18",
    );
  });

  it("finds the evening rush, what it was worth and how fast the texts were", () => {
    expect(built.findings).toEqual([
      "6 PM to 8 PM was the busiest time for missed calls, with 19 of the 67.",
      "The shop was closed for 41 of the 67 missed calls. The 19 jobs booked from them brought back $13,260, 77% of the total.",
      "Half of the first texts went out within 8 seconds of the missed call, and 9 in 10 within 14 seconds.",
    ]);
  });

  it("keeps quotes and moved visits out of the total, and says so", () => {
    expect(built.openSummary).toBe(
      "5 quotes worth $8,300 and 4 callbacks. None of this is in the total.",
    );
    expect(built.counting.notes).toEqual([
      "Business hours used for this report: Monday to Friday 8:00 AM to 6:00 PM, closed on public holidays.",
      "2 existing visits were moved by text. They are not in the total.",
    ]);
    expect(built.foot).toMatch(/Demo data/);
    expect(built.foot).toMatch(/estimates/);
    expect(built.foot).toMatch(/simulated/);
  });
});

describe("what Settings change", () => {
  it("follows edited prices", () => {
    const jobValues = { ...settings.jobValues };
    const before = report(seededMonth(NORTHLINE).calls);
    const burst = before.jobs.filter((job) => job.kind === "Burst pipe");
    expect(burst.length).toBeGreaterThan(0);
    const raised = { ...jobValues, burst_pipe: 1_000_650 } as ShopSettings["jobValues"];
    const after = report(seededMonth(NORTHLINE, { jobValues: raised }).calls);
    expect(after.total).toBe(before.total + burst.length * 1_000_000);
    expect(sum(after.jobs.map((job) => job.value))).toBe(after.total);
  });

  it("follows edited hours, down to a shop that never opens or never closes", () => {
    const shut = settings.hours.map((day) => ({ ...day, open: false })) as WeekHours;
    const closed = report(seededMonth(NORTHLINE, { hours: shut }).calls, {
      opening: { ...settings, hours: shut },
    });
    expect(closed.findings[1]).toBe(
      "The shop was closed for all 67 missed calls. The 31 jobs booked from them brought back $17,175, all of the total.",
    );
    expect(closed.counting.notes[0]).toBe("Business hours used for this report: closed all week.");

    const always = settings.hours.map(() => ({
      open: true,
      from: "00:00",
      to: "23:59",
    })) as WeekHours;
    const open = report(seededMonth(NORTHLINE, { hours: always }).calls, {
      opening: { ...settings, hours: always },
    });
    expect(open.metrics.afterHours).toBe(0);
    expect(open.findings[1]).toBe("Every missed call came in while the shop was open.");
  });
});

describe("very little to report", () => {
  it("holds together without a single call", () => {
    const empty = report([]);
    expect(empty.headline).toBe("Northline did not miss a call in this period.");
    expect(empty.findings).toEqual([]);
    expect([empty.jobs, empty.open, empty.total]).toEqual([[], [], 0]);
    expect(empty.jobsSummary).toBe("No missed call became a booked job in this period.");
    expect(empty.openSummary).toBe("Nothing is waiting on a quote or a callback.");
    expect(JSON.stringify(empty)).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("words one call as one call", () => {
    const one = report([resolvedCall({ job: { valueOverride: 650 } })]);
    expect(one.headline).toBe(
      "The one call Northline missed became a booked job, worth an estimated $650.",
    );
    expect(one.findings).toEqual([
      "The shop was closed when the call came in. The one job booked from it brought back $650, all of the total.",
      "Every first text went out within 8 seconds of the missed call.",
    ]);
    const daytime = report([resolvedCall({ at: "2026-12-16T10:00:00" })]);
    expect(daytime.findings[0]).toBe("The missed call came in while the shop was open.");
  });

  it("does not call anything the slowest tenth of a few texts", () => {
    const after = (...seconds: number[]) => {
      const { findings, figures } = report(
        seconds.map((textBackSec) => resolvedCall({ call: { textBackSec } })),
      );
      return [findings.at(-1), figures.find((figure) => figure.id === "speed")?.detail];
    };
    expect(after(6, 9, 40)).toEqual([
      "Half of the first texts went out within 9 seconds of the missed call, and all of them within 40 seconds.",
      "All within 40 s",
    ]);
    expect(after(...Array.from({ length: 19 }, () => 8), 40)).toEqual([
      "9 in 10 first texts went out within 8 seconds of the missed call.",
      "9 in 10 within 8 s",
    ]);
  });

  it("does not claim a win where there was none", () => {
    const silent = report([resolvedCall({ call: { replied: false, textBackSec: null } })]);
    expect(silent.headline).toBe(
      "The one call Northline missed has not turned into a booked job yet.",
    );
    expect(silent.figures.find((figure) => figure.id === "speed")?.value).toBe("No texts");
    expect(silent.figures.find((figure) => figure.id === "average")?.value).toBe("None yet");
    const several = report(manyCalls(3, () => ({ call: { replied: false } })));
    expect(several.headline).toBe(
      "None of the 3 calls Northline missed has turned into a booked job yet.",
    );
  });

  it("names a job without a tech", () => {
    const [job] = report([resolvedCall({ job: { techId: null } })]).jobs;
    expect(job?.tech).toBe("Not assigned");
  });
});

describe("a lot to report", () => {
  it("stays exact and quick with 400 calls over 90 days", () => {
    const calls = manyCalls(400, (index) => ({
      at: `2026-${index % 2 ? "12" : "10"}-${String((index % 25) + 1).padStart(2, "0")}T${String(index % 24).padStart(2, "0")}:15:00`,
      job: { valueOverride: 100 + index },
    }));
    const started = performance.now();
    const built = report(calls, { range: lastDays(90, TODAY) });
    expect(performance.now() - started).toBeLessThan(250);
    expect(built.missedOverTime.by).toBe("week");
    expect(sum(built.jobs.map((job) => job.value))).toBe(built.total);
    expect(built.total).toBe(summarize(callsInRange(calls, built.period.range)).revenue);
  });
});
