import { describe, expect, it } from "vitest";
import { scenariosFor } from "@/data/scenarios";
import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { buildRun } from "@/lib/engine";
import { isAfterHours } from "@/lib/hours";
import { callsInRange, lastDays, summarize } from "@/lib/metrics";
import { resolveActivity } from "@/lib/resolve";
import { withDay } from "@/lib/settings-edit";
import {
  areaDecision,
  askedIn,
  callsUnder,
  missedByWeekday,
  momentWhen,
  ownerAlertIn,
  revenueByIssue,
  workOutside,
} from "@/lib/settings-effects";
import type { DayHours, ShopSettings, WeekHours } from "@/lib/types";

const TODAY = "2026-12-18";
const MONTH = lastDays(30, TODAY);

const desks = SHOPS.map((shop) => {
  const settings = defaultSettings(shop);
  const activity = resolveActivity({ shop, settings, ...buildSeed(shop, TODAY) });
  return { name: shop.shortName, shop, settings, activity };
});
type Desk = (typeof desks)[number];
const [northline] = desks as [Desk, ...Desk[]];

const runsWith = ({ shop, activity }: Desk, settings: ShopSettings) =>
  scenariosFor(shop, TODAY).map((scenario) =>
    buildRun({ scenario, shop, settings, demoDay: TODAY, jobs: activity.jobs }),
  );
const runNamed = (desk: Desk, settings: ShopSettings, id: string) => {
  const run = runsWith(desk, settings).find(({ scenarioId }) => scenarioId === id);
  if (!run) throw new Error(`No call named ${id}`);
  return run;
};

describe.each(desks)("a month of missed calls at $name", ({ shop, settings, activity }) => {
  const month = callsInRange(activity.calls, MONTH);

  it("adds up over the week to the headline numbers", () => {
    const week = missedByWeekday(month);
    const { missed, afterHours } = summarize(month);
    expect(week).toHaveLength(7);
    expect(week.reduce((sum, day) => sum + day.missed, 0)).toBe(missed);
    expect(week.reduce((sum, day) => sum + day.missedClosed, 0)).toBe(afterHours);
    for (const { marks, missed: onDay, missedClosed } of week) {
      expect(marks).toHaveLength(onDay);
      expect(marks.filter(({ closed }) => closed)).toHaveLength(missedClosed);
      for (const { lane, minute } of marks) {
        expect([0, 1, 2]).toContain(lane);
        expect(minute).toBeGreaterThanOrEqual(0);
        expect(minute).toBeLessThan(24 * 60);
      }
    }
  });

  it("follows the hours, and goes back when they do", () => {
    const early = withDay(settings.hours, 5, { open: true, from: "08:00", to: "13:00" });
    const now = summarize(callsUnder({ ...settings, hours: early }, shop, activity, MONTH));
    const before = summarize(month);
    expect(now.missed).toBe(before.missed);
    expect(now.afterHours).toBeGreaterThan(before.afterHours);
    expect(callsUnder(settings, shop, activity, MONTH)).toEqual(month);
  });

  it("splits the revenue over the jobs without losing a dollar", () => {
    const { booked, revenue } = summarize(month);
    const rows = revenueByIssue(month, shop.trade);
    expect(rows.reduce((sum, row) => sum + row.booked, 0)).toBe(booked);
    expect(rows.reduce((sum, row) => sum + row.revenue, 0)).toBe(revenue);
    for (const row of rows) {
      expect(row.revenue).toBe(row.booked * (settings.jobValues[row.issue.id] ?? NaN));
    }
  });

  it("only counts work from places that were taken off the list", () => {
    expect(workOutside(month, settings.serviceAreas)).toEqual({ areas: [], booked: 0, revenue: 0 });
    const { booked, revenue } = summarize(month);
    const nowhere = workOutside(month, []);
    expect(nowhere).toMatchObject({ booked, revenue });
    const [place = ""] = nowhere.areas;
    const without = workOutside(
      month,
      settings.serviceAreas.filter((area) => area !== place),
    );
    expect(without.areas).toEqual([place]);
    expect(without.booked).toBeGreaterThan(0);
    expect(without.booked).toBeLessThan(booked);
  });
});

describe("prices", () => {
  it("move the revenue by the number of jobs that carry them", () => {
    const { shop, settings, activity } = northline;
    const dearer = { ...settings, jobValues: { ...settings.jobValues, burst_pipe: 750 } };
    const before = summarize(callsUnder(settings, shop, activity, MONTH));
    const now = summarize(callsUnder(dearer, shop, activity, MONTH));
    expect(before.revenue).toBe(17_175);
    expect(now.revenue - before.revenue).toBe(4 * 100);
  });
});

describe("a moment to show a greeting at", () => {
  const { settings } = northline;
  const { hours } = settings;
  const night = `${TODAY}T19:42:10`;
  const noon = `${TODAY}T12:00:00`;

  it("is the one asked for whenever it fits", () => {
    expect(momentWhen("closed", night, settings)).toBe(night);
    expect(momentWhen("open", noon, settings)).toBe(noon);
  });

  it("moves to the next time the greeting would go out", () => {
    // December 25th, 2026 is a Friday and the shop opens again on Monday.
    expect(momentWhen("open", night, settings)).toBe("2026-12-21T08:00:00");
    const late = {
      ...settings,
      hours: withDay(hours, 5, { open: true, from: "08:00", to: "21:00" }),
    };
    const closing = momentWhen("closed", night, late);
    expect(closing).toBe(`${TODAY}T21:00:00`);
    expect(isAfterHours(closing ?? "", late)).toBe(true);
  });

  it("does not exist for a shop that never opens", () => {
    const never = hours.map((day): DayHours => ({ ...day, open: false })) as WeekHours;
    const shut = { ...settings, hours: never };
    expect(momentWhen("open", noon, shut)).toBeNull();
    expect(momentWhen("closed", noon, shut)).toBe(noon);
  });
});

describe("the questions a call goes through", () => {
  const { settings } = northline;
  const asked = (next: ShopSettings) =>
    askedIn(runNamed(northline, next, "burst-pipe"), next.intakeQuestions).map(({ id }) => id);

  it("come in the order of Settings, and only the ones that fit", () => {
    expect(asked(settings)).toEqual(["shutoff", "address", "access"]);
    const turned = { ...settings, intakeQuestions: [...settings.intakeQuestions].reverse() };
    expect(asked(turned)).toEqual(["access", "address", "shutoff"]);
  });

  it("include the shop's own, answered the way the owner typed", () => {
    const own = {
      id: "custom-1",
      label: "Dog",
      text: "Is there a dog?",
      enabled: true,
      custom: true,
      demoReply: "two of them",
    };
    const next = { ...settings, intakeQuestions: [own, ...settings.intakeQuestions] };
    const [first] = askedIn(runNamed(northline, next, "burst-pipe"), next.intakeQuestions);
    expect(first).toMatchObject({ id: "custom-1", reply: { text: "two of them" } });
  });

  it.each(desks)("can be read back from every call at $name", (desk) => {
    for (const run of runsWith(desk, desk.settings)) {
      const pairs = askedIn(run, desk.settings.intakeQuestions);
      const ids = pairs.map(({ id }) => id);
      const order = desk.settings.intakeQuestions.map(({ id }) => id);
      expect(ids, run.scenarioId).toEqual(order.filter((id) => ids.includes(id)));
      for (const { question, reply } of pairs) {
        expect(question.from).toBe("ringback");
        expect(reply.from).toBe("caller");
      }
    }
  });
});

describe("how an owner alert reads", () => {
  it("leads with the reason and says who to call", () => {
    const { settings } = northline;
    expect(ownerAlertIn(runNamed(northline, settings, "burst-pipe"))).toEqual({
      at: `${TODAY}T19:42:44`,
      caller: "Priya",
      reason: "Emergency call.",
      text: "Emergency call. Priya, 416-•••-••27: “Pipe burst under my kitchen sink, water everywhere!!”",
    });
    expect(ownerAlertIn(runNamed(northline, settings, "only-toilet"))).toBeNull();
  });

  it.each(desks)("goes out exactly when the rules say so at $name", (desk) => {
    const { escalation } = desk.settings;
    const silent = { ...escalation, rules: { ...escalation.rules } };
    for (const rule of Object.keys(silent.rules))
      silent.rules[rule as keyof typeof silent.rules] = false;
    for (const run of runsWith(desk, { ...desk.settings, escalation: silent })) {
      expect(ownerAlertIn(run), run.scenarioId).toBeNull();
    }
    const alerts = runsWith(desk, desk.settings).flatMap((run) => ownerAlertIn(run) ?? []);
    expect(alerts.length).toBeGreaterThan(2);
    for (const { reason, text, caller } of alerts) {
      expect(reason).toMatch(/^\p{Lu}.*[.!?]$/u);
      expect(reason).not.toContain("alerted at");
      expect(text).toContain(caller);
    }
  });
});

describe("what the service area decides", () => {
  const { settings } = northline;
  const custom = {
    id: "custom-1",
    label: "Parking",
    text: "Is there parking out front?",
    enabled: true,
    custom: true,
    demoReply: "driveway is free",
  };

  it("starts from the address, whatever is asked after it", () => {
    const asked = { ...settings, intakeQuestions: [...settings.intakeQuestions, custom] };
    const run = runNamed(northline, asked, "out-of-area");
    const decision = areaDecision(run, asked.intakeQuestions);
    expect(decision?.address.text).toBe("15 corvane st, ajax");
    expect(decision?.inArea).toBe(false);
    expect(decision?.after[0]?.text).toContain("Ajax is past where we drive");
  });

  it("turns into a visit once the town is on the list", () => {
    const wider = { ...settings, serviceAreas: [...settings.serviceAreas, "Ajax"] };
    const run = runNamed(northline, wider, "out-of-area");
    const decision = areaDecision(run, wider.intakeQuestions);
    expect(decision?.inArea).toBe(true);
    expect(decision?.after.at(-1)?.text).toContain("Booked.");
    expect(run.job?.status).toBe("booked");
  });

  it("is not part of a call where nobody gives an address", () => {
    const run = runNamed(northline, settings, "wrong-number");
    expect(areaDecision(run, settings.intakeQuestions)).toBeNull();
  });
});
