import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import { scenariosFor } from "@/data/scenarios";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { buildSeedThread } from "@/data/threads";
import { filterCalls, NO_FILTERS, type CallFilters } from "@/lib/call-filters";
import {
  callerName,
  callKind,
  countOptions,
  exportRange,
  filterGroups,
  filterWords,
  groupByDay,
  keepToTrade,
  moveDate,
  neighbours,
  NEWEST_FIRST,
  periodLabel,
  sortCalls,
  trackTimes,
  waysOut,
  whyNoText,
  type CallColumn,
} from "@/lib/call-log";
import { buildRun, frameAt } from "@/lib/engine";
import { resolveActivity } from "@/lib/resolve";
import { dayOf } from "@/lib/time";
import type { ResolvedCall, Shop } from "@/lib/types";

const TODAY = "2026-12-25";

const desk = (shop: Shop) => {
  const settings = defaultSettings(shop);
  return { shop, settings, ...resolveActivity({ shop, settings, ...buildSeed(shop, TODAY) }) };
};
const desks = SHOPS.map(desk);
const [northline] = desks as [(typeof desks)[number], ...typeof desks];
const { calls } = northline;

const filters = (change: Partial<CallFilters>): CallFilters => ({ ...NO_FILTERS, ...change });

describe("putting calls in order", () => {
  it("starts with the newest", () => {
    expect(sortCalls(calls, NEWEST_FIRST)).toEqual(calls);
    expect(sortCalls(calls, { column: "when", direction: "asc" })).toEqual([...calls].reverse());
  });

  it("leaves calls with nothing in the column for last, whichever way it is sorted", () => {
    const columns: [CallColumn, (call: ResolvedCall) => unknown][] = [
      ["caller", (call) => call.caller.firstName],
      ["area", (call) => call.caller.area],
      ["issue", (call) => call.issueLabel],
      ["textBack", (call) => call.textBackSec],
      ["value", (call) => call.value],
    ];
    for (const [column, valueOf] of columns) {
      const [up, down] = (["asc", "desc"] as const).map((direction) =>
        sortCalls(calls, { column, direction }).map(valueOf),
      ) as [unknown[], unknown[]];
      const filled = up.filter((value) => value !== null);
      expect(up.slice(0, filled.length)).toEqual(filled);
      expect(down.slice(0, filled.length)).toEqual([...filled].reverse());
      expect(filled.length).toBeLessThan(calls.length);
    }
  });

  it("sorts names the way people do and money by amount", () => {
    const names = sortCalls(calls, { column: "caller", direction: "asc" }).flatMap(
      ({ caller }) => caller.firstName ?? [],
    );
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "en")));
    const values = sortCalls(calls, { column: "value", direction: "desc" }).flatMap(
      ({ value }) => value ?? [],
    );
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });

  it("keeps the newest first among equals", () => {
    const drains = sortCalls(calls, { column: "issue", direction: "asc" }).filter(
      ({ issueId }) => issueId === "clogged_drain",
    );
    expect(drains).toEqual(calls.filter(({ issueId }) => issueId === "clogged_drain"));
  });

  it("cuts the list into days without losing a call", () => {
    const days = groupByDay(calls);
    expect(days[0]).toMatchObject({ day: TODAY });
    expect(new Set(days.map(({ day }) => day)).size).toBe(days.length);
    expect(days.flatMap((group) => group.calls)).toEqual(calls);
    for (const { day, calls: onDay } of days) {
      expect(onDay.every((call) => dayOf(call.at) === day)).toBe(true);
    }
    expect(groupByDay([])).toEqual([]);
  });
});

describe("moving through the list", () => {
  it("knows what comes before and after", () => {
    const [first, second, third] = calls as [ResolvedCall, ResolvedCall, ResolvedCall];
    expect(neighbours(calls, second.id)).toEqual({ position: 2, previous: first, next: third });
    expect(neighbours(calls, first.id)).toMatchObject({ position: 1, previous: null });
    expect(neighbours(calls, calls.at(-1)?.id ?? "")).toMatchObject({ next: null });
  });

  it("leads into the list from a call that a filter hides", () => {
    expect(neighbours(calls, "NL-C0000")).toEqual({
      position: null,
      previous: null,
      next: calls[0],
    });
    expect(neighbours([], "NL-C0000")).toEqual({ position: null, previous: null, next: null });
  });
});

describe("saying what is filtered", () => {
  const busy = filters({
    query: " Priya ",
    period: { days: 7 },
    types: ["voicemail", "answered"],
    outcomes: ["answered", "booked"],
    urgencies: ["none"],
    issueIds: ["burst_pipe"],
    afterHours: true,
  });

  it("has one word for each thing that was picked", () => {
    expect(filterWords(NO_FILTERS)).toEqual([]);
    const words = filterWords(busy);
    expect(words.map(({ label }) => label)).toEqual([
      "“Priya”",
      "Last 7 days",
      "Voicemail",
      "Answered",
      "Answered live",
      "Booked",
      "Not a job",
      "Burst pipe",
      "After hours",
    ]);
    expect(new Set(words.map(({ id }) => id)).size).toBe(words.length);
    expect(filterWords(filters({ afterHours: false }))[0]?.label).toBe("During business hours");
  });

  it("takes away one word and leaves the rest", () => {
    const without = (id: string) => filterWords(busy).find((word) => word.id === id)?.without;
    expect(without("voicemail")).toEqual({ ...busy, types: ["answered"] });
    expect(without("outcome-booked")).toEqual({ ...busy, outcomes: ["answered"] });
    expect(without("query")).toEqual({ ...busy, query: "" });
    expect(without("period")).toEqual({ ...busy, period: null });
    let left = busy;
    while (filterWords(left).length > 0) left = filterWords(left)[0]?.without ?? NO_FILTERS;
    expect(left).toEqual(NO_FILTERS);
  });

  it("reads a period out the way it was picked", () => {
    expect(periodLabel({ days: 30 })).toBe("Last 30 days");
    expect(periodLabel({ days: 1 })).toBe("Today");
    expect(periodLabel({ from: TODAY, to: TODAY })).toBe("Fri Dec 25");
    expect(periodLabel({ from: "2026-12-21", to: TODAY })).toBe("Mon Dec 21 to Fri Dec 25");
  });

  it("drops the jobs of another trade", () => {
    const mixed = filters({ issueIds: ["burst_pipe", "roof_leak"] });
    expect(keepToTrade(mixed, "roofing").issueIds).toEqual(["roof_leak"]);
    expect(keepToTrade(busy, "plumbing")).toBe(busy);
  });
});

describe("counting the calls behind each choice", () => {
  it("promises exactly what picking it delivers", () => {
    const current = filters({ types: ["missed_after_hours"], urgencies: ["emergency"] });
    const counts = countOptions(calls, current, TODAY);
    const found = (change: Partial<CallFilters>) =>
      filterCalls(calls, { ...current, ...change }, TODAY).length;
    expect(counts.types.missed_on_job ?? 0).toBe(found({ types: ["missed_on_job"] }));
    expect(counts.types.missed_after_hours ?? 0).toBe(found({}));
    expect(counts.outcomes.booked ?? 0).toBe(found({ outcomes: ["booked"] }));
    expect(counts.urgencies.routine ?? 0).toBe(found({ urgencies: ["routine"] }));
    expect(counts.issueIds.burst_pipe ?? 0).toBe(found({ issueIds: ["burst_pipe"] }));
  });
});

describe("the lists to pick from", () => {
  const group = (current: CallFilters, id: string) => {
    const found = filterGroups(calls, current, TODAY, "plumbing").find((each) => each.id === id);
    if (!found) throw new Error(`No list called ${id}.`);
    return found;
  };
  const option = (current: CallFilters, id: string, value: string) => {
    const found = group(current, id).options.find((each) => each.value === value);
    if (!found) throw new Error(`${id} has no ${value}.`);
    return found;
  };

  it("offers the jobs of the trade and nothing from another one", () => {
    expect(group(NO_FILTERS, "issueIds").options.map(({ label }) => label)).toContain("Burst pipe");
    const roofing = filterGroups(calls, NO_FILTERS, TODAY, "roofing").at(-1);
    expect(roofing?.options.map(({ value }) => value)).not.toContain("burst_pipe");
  });

  it("adds an option when it is pressed and takes it out when it is pressed again", () => {
    const one = option(NO_FILTERS, "outcomes", "lost").pressed;
    expect(one).toEqual(filters({ outcomes: ["lost"] }));
    expect(option(one, "outcomes", "lost").picked).toBe(true);
    // Picked second, listed first: the order of the list decides, not the order of the presses.
    const two = option(one, "outcomes", "booked").pressed;
    expect(two.outcomes).toEqual(["booked", "lost"]);
    expect(group(two, "outcomes").picked).toBe(2);
    expect(option(two, "outcomes", "lost").pressed).toEqual(filters({ outcomes: ["booked"] }));
  });

  it("says how many calls stand behind an option", () => {
    const current = filters({ types: ["missed_after_hours"] });
    const { count, pressed } = option(current, "outcomes", "booked");
    expect(count).toBeGreaterThan(5);
    expect(filterCalls(calls, pressed, TODAY)).toHaveLength(count);
    expect(option(current, "outcomes", "answered").count).toBe(0);
  });
});

describe("when nothing matches", () => {
  it("names the filters that stand in the way, the most helpful first", () => {
    const current = filters({ query: "priti", outcomes: ["screened"], period: { days: 7 } });
    expect(filterCalls(calls, current, TODAY)).toEqual([]);
    const ways = waysOut(calls, current, TODAY);
    expect(ways.map(({ word }) => word.label)).toEqual(
      expect.arrayContaining(["“priti”", "Screened out"]),
    );
    for (const { word, count } of ways) {
      expect(filterCalls(calls, word.without, TODAY)).toHaveLength(count);
      expect(count).toBeGreaterThan(0);
    }
    const counts = ways.map(({ count }) => count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("has nothing to offer when no single filter is to blame", () => {
    const current = filters({ query: "zzz", types: ["spam"], outcomes: ["booked"] });
    expect(waysOut(calls, current, TODAY)).toEqual([]);
  });
});

describe("picking dates", () => {
  const range = { from: "2026-12-10", to: "2026-12-20" };

  it("moves one end and leaves the other", () => {
    expect(moveDate(range, "from", "2026-12-12")).toEqual({ from: "2026-12-12", to: "2026-12-20" });
    expect(moveDate(range, "to", "2026-12-12")).toEqual({ from: "2026-12-10", to: "2026-12-12" });
  });

  it("never ends before it starts", () => {
    const late = "2026-12-24";
    expect(moveDate(range, "from", late)).toEqual({ from: late, to: late });
    const early = "2026-12-01";
    expect(moveDate(range, "to", early)).toEqual({ from: early, to: early });
  });
});

describe("the days a file covers", () => {
  it("is the period, or everything there is", () => {
    expect(exportRange({ days: 7 }, calls, TODAY)).toEqual({ from: "2026-12-19", to: TODAY });
    const oldest = dayOf(calls.at(-1)?.at ?? TODAY);
    expect(exportRange(null, calls, TODAY)).toEqual({ from: oldest, to: TODAY });
    expect(exportRange(null, [], TODAY)).toEqual({ from: TODAY, to: TODAY });
  });
});

describe("naming the kind of call", () => {
  it("says after hours once, and only when it was", () => {
    const kinds = new Set(calls.map(callKind));
    expect(kinds).toContain("Missed after hours");
    expect(kinds).toContain("Missed on a job");
    expect(kinds).toContain("Voicemail");
    expect(kinds).toContain("Voicemail after hours");
    for (const call of calls) {
      const said = callKind(call).split("after hours").length - 1;
      expect(said, call.id).toBe(call.afterHours ? 1 : 0);
    }
  });
});

describe("a call without a conversation", () => {
  it.each(desks)("always says why at $shop.shortName", ({ calls: all }) => {
    for (const call of all) {
      expect(whyNoText(call) === null, call.id).toBe(call.textBackSec !== null);
    }
    const reasons = all.flatMap((call) => whyNoText(call) ?? []);
    expect(new Set(reasons).size).toBe(3);
  });

  it("does not make a name up", () => {
    for (const call of calls) {
      const { firstName } = call.caller;
      expect(callerName(call)).toBe(
        firstName ?? (call.type === "spam" ? "Spam caller" : "Unknown caller"),
      );
    }
  });
});

describe("when the lamps lit", () => {
  it.each(desks)("matches every scripted call at $shop.shortName", ({ shop, settings, jobs }) => {
    for (const scenario of scenariosFor(shop, TODAY)) {
      const run = buildRun({ scenario, shop, settings, demoDay: TODAY, jobs });
      const played = resolveActivity({
        shop,
        settings,
        calls: [run.call],
        jobs: run.job ? [run.job] : [],
      });
      const call = played.calls[0] as ResolvedCall;
      const { lamps } = frameAt(run, run.totalMs);
      expect(trackTimes(call, call.thread ?? []), scenario.id).toEqual(lamps);
    }
  });

  it.each(desks)(
    "lights as many lamps as the log at $shop.shortName",
    ({ shop, settings, ...log }) => {
      const order = ["missed", "texted", "replied", "qualified", "resolved"] as const;
      for (const call of log.calls) {
        const times = trackTimes(call, buildSeedThread(call, shop, settings));
        const lit = call.stage === null ? [] : order.slice(0, order.indexOf(call.stage) + 1);
        expect(Object.keys(times), `${call.id} ${call.outcome}`).toEqual(lit);
        const stamps = lit.map((stage) => times[stage] ?? "");
        expect(stamps, call.id).toEqual([...stamps].sort());
      }
    },
  );
});
