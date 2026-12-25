import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import {
  callFilterParams,
  callsHref,
  countFilters,
  filterCalls,
  NO_FILTERS,
  periodRange,
  readCallFilters,
  readOpenCall,
  replaceCallFilters,
  type CallFilters,
} from "@/lib/call-filters";
import { isMissed, summarize } from "@/lib/metrics";
import { resolveActivity } from "@/lib/resolve";
import { dayOf } from "@/lib/time";
import type { ResolvedCall, Shop } from "@/lib/types";

const TODAY = "2026-12-23";
const [shop] = SHOPS as [Shop, ...Shop[]];
const settings = defaultSettings(shop);
const { calls } = resolveActivity({ shop, settings, ...buildSeed(shop, TODAY) });

const find = (filters: Partial<CallFilters>) =>
  filterCalls(calls, { ...NO_FILTERS, ...filters }, TODAY);

describe("filtering the call log", () => {
  it("shows everything, newest first, until something is picked", () => {
    expect(find({})).toEqual(calls);
    expect(find({})).not.toBe(calls);
  });

  it("agrees with the headline numbers", () => {
    const metrics = summarize(calls);
    expect(find({ types: ["missed_after_hours"] })).toHaveLength(metrics.missedAfterHours);
    expect(find({ outcomes: ["quote_sent"] })).toHaveLength(metrics.quoted);
    expect(find({ afterHours: true }).filter(isMissed)).toHaveLength(metrics.afterHours);
    expect(find({ afterHours: true }).length + find({ afterHours: false }).length).toBe(128);
  });

  it("needs every filter to agree, and any one value within a filter", () => {
    const some = find({ types: ["voicemail", "missed_after_hours"], urgencies: ["emergency"] });
    expect(some.length).toBeGreaterThan(2);
    for (const call of some) {
      expect(["voicemail", "missed_after_hours"]).toContain(call.type);
      expect(call.urgency).toBe("emergency");
    }
    const drains = find({ issueIds: ["clogged_drain"] });
    expect(new Set(drains.map(({ issueLabel }) => issueLabel))).toEqual(new Set(["Clogged drain"]));
  });

  it("counts a period back from today and takes both ends of a date range", () => {
    expect(periodRange({ days: 7 }, TODAY)).toEqual({ from: "2026-12-17", to: TODAY });
    const week = find({ period: { days: 7 } });
    expect(week.length).toBeGreaterThan(10);
    for (const call of week) expect(dayOf(call.at) >= "2026-12-17").toBe(true);
    const oneDay = find({ period: { from: "2026-12-21", to: "2026-12-21" } });
    expect(oneDay.length).toBeGreaterThan(0);
    for (const call of oneDay) expect(dayOf(call.at)).toBe("2026-12-21");
  });
});

describe("searching", () => {
  const known = calls.find((call) => call.job?.address && call.caller.firstName) as ResolvedCall;

  it("finds a call by anything written on it", () => {
    const { caller, job, id, issueLabel } = known;
    for (const query of [
      caller.firstName,
      caller.area,
      caller.maskedNumber,
      caller.maskedNumber.slice(-2),
      issueLabel,
      id,
      job?.id,
      job?.id.toLowerCase().replace("-", ""),
      job?.address,
      `${issueLabel} ${caller.firstName}`,
      `  ${caller.firstName?.toUpperCase()}  `,
    ]) {
      expect(find({ query: query ?? "nothing" }), String(query)).toContain(known);
    }
  });

  it("looks past accents and curly apostrophes", () => {
    const renee = { ...known, caller: { ...known.caller, firstName: "Renée" }, note: "Won’t shut" };
    const search = (query: string) =>
      filterCalls([renee], { ...NO_FILTERS, query }, TODAY).length === 1;
    expect(["renee", "Renée", "won't", "wont shut"].map(search)).toEqual([true, true, true, true]);
    expect(search("renee plumber")).toBe(false);
  });

  it("ignores a search for nothing", () => {
    for (const query of ["", "   ", "-", "•••"]) expect(find({ query })).toHaveLength(128);
  });
});

describe("a filtered log as a link", () => {
  it("comes back as it was", () => {
    const filters: CallFilters = {
      query: "east york & co",
      period: { days: 7 },
      types: ["missed_on_job", "voicemail"],
      outcomes: ["booked"],
      urgencies: ["emergency", "same_day"],
      issueIds: ["burst_pipe"],
      afterHours: false,
    };
    expect(readCallFilters(callFilterParams(filters))).toEqual(filters);
    const dates: CallFilters = { ...NO_FILTERS, period: { from: "2026-12-01", to: "2026-12-05" } };
    expect(readCallFilters(callFilterParams(dates))).toEqual(dates);
    expect([countFilters(NO_FILTERS), countFilters(filters), countFilters(dates)]).toEqual([
      0, 7, 1,
    ]);
  });

  it("only mentions what was picked", () => {
    expect(callsHref()).toBe("/calls");
    expect(callsHref({ outcomes: ["booked", "quote_sent"], period: { days: 30 } })).toBe(
      "/calls?days=30&outcome=booked,quote_sent",
    );
    expect(callsHref({ query: "burst pipe" }, "NL-C2041")).toBe(
      "/calls?q=burst+pipe&call=NL-C2041",
    );
  });

  it("opens even when somebody has mangled it", () => {
    for (const link of [
      "type=answered_twice&outcome=&urgency=EMERGENCY&after=maybe&issue=<b>",
      "days=0",
      "days=7.5",
      "days=99999",
      "from=2026-12-05&to=2026-12-01",
      "from=2026-02-31&to=2026-03-04",
      "from=yesterday&to=today",
      "from=2026-12-01",
    ]) {
      expect(readCallFilters(new URLSearchParams(link)), link).toEqual(NO_FILTERS);
    }
    const partly = readCallFilters(new URLSearchParams("type=voicemail,nonsense&days=7"));
    expect(partly).toEqual({ ...NO_FILTERS, types: ["voicemail"], period: { days: 7 } });
  });
});

describe("changing the filters of the page you are on", () => {
  const booked: CallFilters = { ...NO_FILTERS, outcomes: ["booked"] };

  it("replaces its own words and leaves everybody else’s", () => {
    expect(replaceCallFilters("?shop=summit&q=frost&days=7", booked, null)).toBe(
      "?outcome=booked&shop=summit",
    );
    expect(replaceCallFilters("?from=2026-12-01&to=2026-12-05", booked, null)).toBe(
      "?outcome=booked",
    );
  });

  it("opens and closes a call beside any filter", () => {
    const open = replaceCallFilters("?outcome=booked", booked, "NL-C2041");
    expect(open).toBe("?outcome=booked&call=NL-C2041");
    expect(readOpenCall(new URLSearchParams(open))).toBe("NL-C2041");
    expect(replaceCallFilters(open, booked, null)).toBe("?outcome=booked");
  });

  it("leaves a clean address behind when nothing is filtered", () => {
    expect(replaceCallFilters("?q=frost&call=NL-C2041", NO_FILTERS, null)).toBe("");
    expect(readOpenCall(new URLSearchParams("call="))).toBeNull();
    expect(readOpenCall(new URLSearchParams())).toBeNull();
  });
});
