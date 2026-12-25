import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { callsInRange, lastDays, previousRange, quantile, summarize } from "@/lib/metrics";
import { resolveActivity } from "@/lib/resolve";
import type { CallEvent, Job, Shop } from "@/lib/types";

const shop = SHOPS[0] as Shop;
const settings = defaultSettings(shop);

function call(id: string, over: Partial<CallEvent> = {}): CallEvent {
  return {
    id,
    shopId: shop.id,
    at: "2026-12-23T19:00:00",
    disposition: "missed",
    caller: { firstName: "Priya", maskedNumber: "416-•••-••27", area: "East York" },
    issueId: "clogged_drain",
    urgency: "same_day",
    durationSec: 24,
    textBackSec: 8,
    replied: true,
    result: "job",
    jobId: null,
    note: "",
    source: "seed",
    scenarioId: null,
    thread: null,
    ...over,
  };
}

function job(id: string, callId: string, over: Partial<Job> = {}): Job {
  return {
    id,
    shopId: shop.id,
    callId,
    createdAt: "2026-12-23T19:03:00",
    status: "booked",
    issueId: "clogged_drain",
    urgency: "same_day",
    customer: "Priya",
    area: "East York",
    address: null,
    slot: null,
    techId: "nl-priti",
    note: "",
    rescheduled: false,
    ownerAlerted: false,
    valueOverride: null,
    source: "seed",
    ...over,
  };
}

const calls = [
  call("c1", { jobId: "j1" }),
  call("c2", { jobId: "j2", at: "2026-12-23T11:00:00" }),
  call("c3", { jobId: "j3" }),
  call("c4", { result: "wrong_number", issueId: null, urgency: "none" }),
  call("c5", { result: "no_reply", replied: false, disposition: "voicemail", textBackSec: 30 }),
  call("c6", { result: "answered", disposition: "answered", textBackSec: null, replied: false }),
  call("c7", { result: "screened", disposition: "spam", textBackSec: null, replied: false }),
];
const jobs = [
  job("j1", "c1"),
  job("j2", "c2", { status: "quote_sent", issueId: "water_heater" }),
  job("j3", "c3", { rescheduled: true }),
];

describe("summarize", () => {
  const { calls: resolved } = resolveActivity({ shop, settings, calls, jobs });
  const metrics = summarize(resolved);

  it("counts misses, not spam or answered calls", () => {
    expect(metrics.totalCalls).toBe(7);
    expect(metrics.missed).toBe(5);
    expect(metrics.missedOnJob).toBe(1);
    expect(metrics.missedAfterHours).toBe(3);
    expect(metrics.voicemail).toBe(1);
    expect(metrics.afterHoursShare).toBe(4 / 5);
  });

  it("keeps moved visits and quotes out of recovered revenue", () => {
    expect(metrics.conversations).toBe(3);
    expect(metrics.booked).toBe(1);
    expect(metrics.moved).toBe(1);
    expect(metrics.quoted).toBe(1);
    expect(metrics.revenue).toBe(285);
    expect(metrics.quotedValue).toBe(1850);
  });

  it("follows Settings", () => {
    const priced = { ...settings, jobValues: { ...settings.jobValues, clogged_drain: 400 } };
    const again = resolveActivity({ shop, settings: priced, calls, jobs });
    expect(summarize(again.calls).revenue).toBe(400);
  });

  it("follows board edits, and a hand-set price beats Settings", () => {
    const lost = resolveActivity({
      shop,
      settings,
      calls,
      jobs,
      patches: { j1: { status: "lost" } },
    });
    expect(summarize(lost.calls)).toMatchObject({ booked: 0, lost: 1, revenue: 0 });
    const priced = resolveActivity({
      shop,
      settings,
      calls,
      jobs,
      patches: { j1: { valueOverride: 510 } },
    });
    expect(summarize(priced.calls).revenue).toBe(510);
  });

  it("returns zeros, not NaN, for an empty range", () => {
    expect(summarize([])).toMatchObject({ missed: 0, recoveryRate: 0, averageJob: 0 });
    expect(summarize([]).medianTextBackSec).toBeNull();
  });
});

describe("ranges", () => {
  it("includes both ends", () => {
    const range = lastDays(30, "2026-12-25");
    expect(range).toEqual({ from: "2026-11-26", to: "2026-12-25" });
    expect(previousRange(range)).toEqual({ from: "2026-10-27", to: "2026-11-25" });
    expect(callsInRange(calls as never[], { from: "2026-12-23", to: "2026-12-23" })).toHaveLength(
      7,
    );
    expect(callsInRange(calls as never[], { from: "2026-12-24", to: "2026-12-25" })).toHaveLength(
      0,
    );
  });

  it("uses the nearest rank for quantiles", () => {
    expect(quantile([9, 1, 5], 0.5)).toBe(5);
    expect(quantile([1, 2, 3, 4], 0.9)).toBe(4);
    expect(quantile([], 0.5)).toBeNull();
  });
});
