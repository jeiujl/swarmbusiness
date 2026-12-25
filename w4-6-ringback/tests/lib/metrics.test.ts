import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import {
  callsInRange,
  lastDays,
  previousRange,
  quantile,
  summarize,
  type Metrics,
} from "@/lib/metrics";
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
    const { medianTextBackSec, p90TextBackSec, ...rest } = summarize([]);
    expect([medianTextBackSec, p90TextBackSec]).toEqual([null, null]);
    expect(Object.values(rest).every((value) => value === 0)).toBe(true);
  });

  it("agrees with a count done by hand", () => {
    const evening = "2026-12-23T19:00:00";
    const noon = "2026-12-23T12:00:00";
    const quiet = { result: "no_reply", replied: false } as const;
    const untexted = { textBackSec: null, replied: false } as const;
    const log = [
      call("a1", { at: evening, jobId: "b1", textBackSec: 6 }),
      call("a2", { at: noon, jobId: "b2", textBackSec: 7 }),
      call("a3", { at: noon, jobId: "b3", textBackSec: 8, disposition: "voicemail" }),
      call("a4", { at: evening, jobId: "b4", textBackSec: 9 }),
      call("a5", { at: evening, jobId: "b5", textBackSec: 10 }),
      call("a6", { at: noon, jobId: "b6", textBackSec: 11 }),
      call("a7", { at: noon, jobId: "b7", textBackSec: 12 }),
      call("a8", { ...quiet, at: evening, textBackSec: 48 }),
      // A landline: no text could go out.
      call("a9", { ...quiet, ...untexted, at: noon, disposition: "voicemail" }),
      call("a10", { at: noon, result: "wrong_number", textBackSec: 5 }),
      call("a11", { at: evening, result: "opted_out", textBackSec: 8 }),
      call("a12", { ...untexted, at: noon, result: "answered", disposition: "answered" }),
      call("a13", { ...untexted, at: evening, result: "answered", disposition: "answered" }),
      call("a14", { ...untexted, at: evening, result: "screened", disposition: "spam" }),
    ];
    const board = [
      job("b1", "a1", { issueId: "burst_pipe" }),
      job("b2", "a2", { issueId: "toilet" }),
      job("b3", "a3", { valueOverride: 100 }),
      job("b4", "a4", { rescheduled: true, issueId: "sewer_backup" }),
      job("b5", "a5", { status: "quote_sent", issueId: "water_heater" }),
      job("b6", "a6", { status: "needs_callback" }),
      job("b7", "a7", { status: "lost" }),
    ];
    const { calls: resolved } = resolveActivity({ shop, settings, calls: log, jobs: board });
    const byHand: Metrics = {
      totalCalls: 14,
      answered: 2,
      spam: 1,
      missed: 11,
      missedOnJob: 4,
      missedAfterHours: 5,
      voicemail: 2,
      afterHours: 5,
      afterHoursShare: 5 / 11,
      textedBack: 10,
      conversations: 7,
      recoveryRate: 7 / 11,
      booked: 3,
      moved: 1,
      quoted: 1,
      callbacks: 1,
      lost: 1,
      noReply: 2,
      byPhone: 0,
      wrongNumber: 1,
      optedOut: 1,
      revenue: 650 + 240 + 100,
      afterHoursRevenue: 650,
      quotedValue: 1850,
      averageJob: 330,
      medianTextBackSec: 8,
      p90TextBackSec: 12,
    };
    expect(summarize(resolved)).toEqual(byHand);
  });

  it("gives a text no credit for work that was won on the phone", () => {
    const log = [
      call("p1", { jobId: "q1" }),
      // Nobody could text the first one, and the second one never wrote back.
      call("p2", { jobId: "q2", replied: false, textBackSec: null }),
      call("p3", { jobId: "q3", replied: false }),
    ];
    const board = [
      job("q1", "p1"),
      job("q2", "p2", { source: "by_hand" }),
      job("q3", "p3", { source: "by_hand", status: "needs_callback" }),
    ];
    const { calls: rung } = resolveActivity({ shop, settings, calls: log, jobs: board });
    expect(rung.map(({ outcome }) => outcome).toSorted()).toEqual([
      "booked",
      "booked",
      "needs_callback",
    ]);
    expect(summarize(rung)).toMatchObject({
      missed: 3,
      conversations: 1,
      booked: 1,
      callbacks: 0,
      noReply: 0,
      byPhone: 2,
      revenue: 285,
    });
  });

  it("adds up", () => {
    for (const { missed, conversations, ...m } of [metrics, summarize(resolved.slice(0, 3))]) {
      expect(m.answered + m.spam + missed).toBe(m.totalCalls);
      expect(m.missedOnJob + m.missedAfterHours + m.voicemail).toBe(missed);
      expect(conversations + m.noReply + m.byPhone + m.wrongNumber + m.optedOut).toBe(missed);
      expect(m.booked + m.moved + m.quoted + m.callbacks + m.lost).toBe(conversations);
    }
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

  it("counts calendar days, not lots of 24 hours", () => {
    // Clocks change in Ontario on March 14 and November 7 in 2027.
    expect(lastDays(7, "2027-03-17")).toEqual({ from: "2027-03-11", to: "2027-03-17" });
    expect(lastDays(7, "2027-11-10")).toEqual({ from: "2027-11-04", to: "2027-11-10" });
    expect(previousRange({ from: "2028-03-01", to: "2028-03-01" })).toEqual({
      from: "2028-02-29",
      to: "2028-02-29",
    });
  });

  it("uses the nearest rank for quantiles", () => {
    expect(quantile([9, 1, 5], 0.5)).toBe(5);
    expect(quantile([1, 2, 3, 4], 0.9)).toBe(4);
    expect(quantile([7], 0)).toBe(7);
    expect(quantile([], 0.5)).toBeNull();
  });
});
