import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { scenariosFor } from "@/data/scenarios";
import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { offerSlots } from "@/lib/engine";
import { DEMO_CLOCK, isWorkingDay } from "@/lib/demo-day";
import { holidayOn } from "@/lib/holidays";
import { isAfterHours } from "@/lib/hours";
import { quantile, summarize, type Metrics } from "@/lib/metrics";
import { resolveActivity, type Activity } from "@/lib/resolve";
import { addDays, addMinutes, dayOf, isWeekend } from "@/lib/time";
import type { DayKey, ResolvedCall, ResolvedJob, Shop } from "@/lib/types";

/** The shops keep daylight-saving time, so the months are built where the clocks change. */
const HOME_ZONE = "America/Toronto";
const zoneBefore = process.env.TZ;
beforeAll(() => void (process.env.TZ = HOME_ZONE));
afterAll(() => {
  if (zoneBefore === undefined) delete process.env.TZ;
  else process.env.TZ = zoneBefore;
});

interface Pinned {
  metrics: Partial<Metrics>;
  voicemailAfterHours: number;
  /** Booked jobs behind the revenue line. */
  mix: Record<string, number>;
  /** What the board shows for the demo day. */
  board: Record<string, number>;
  newestCall: string;
  newestJob: string;
}

/** docs/ARCHITECTURE.md, "Seeded history". Reps say these figures out loud. */
const PINNED: Record<string, Pinned> = {
  northline: {
    metrics: {
      totalCalls: 128,
      answered: 49,
      spam: 12,
      missed: 67,
      missedOnJob: 24,
      missedAfterHours: 34,
      voicemail: 9,
      conversations: 46,
      booked: 31,
      moved: 2,
      quoted: 5,
      callbacks: 4,
      lost: 4,
      wrongNumber: 2,
      optedOut: 1,
      noReply: 18,
      revenue: 17_175,
    },
    voicemailAfterHours: 7,
    mix: {
      burst_pipe: 4,
      sewer_backup: 2,
      water_heater: 3,
      sump_pump: 2,
      clogged_drain: 9,
      toilet: 4,
      leaking_fixture: 4,
      fixture_install: 3,
    },
    board: { booked: 4, needs_callback: 2, quote_sent: 1, lost: 1 },
    newestCall: "NL-C2041",
    newestJob: "NL-4130",
  },
  summit: {
    metrics: {
      totalCalls: 104,
      answered: 41,
      spam: 11,
      missed: 52,
      missedOnJob: 19,
      missedAfterHours: 26,
      voicemail: 7,
      conversations: 37,
      booked: 24,
      moved: 1,
      quoted: 6,
      callbacks: 3,
      lost: 3,
      wrongNumber: 1,
      optedOut: 1,
      noReply: 13,
      revenue: 8_897,
    },
    voicemailAfterHours: 5,
    // No heat in winter and no cooling in summer share a line and a price.
    mix: { out: 8, unit_leak: 4, short_cycling: 4, blower_motor: 3, thermostat: 2, tune_up: 3 },
    board: { booked: 4, needs_callback: 1, quote_sent: 1, lost: 1 },
    newestCall: "SA-C1688",
    newestJob: "SA-2874",
  },
  redcedar: {
    metrics: {
      totalCalls: 82,
      answered: 33,
      spam: 8,
      missed: 41,
      missedOnJob: 16,
      missedAfterHours: 19,
      voicemail: 6,
      conversations: 28,
      booked: 13,
      moved: 1,
      quoted: 8,
      callbacks: 3,
      lost: 3,
      wrongNumber: 1,
      optedOut: 0,
      noReply: 12,
      revenue: 8_150,
    },
    voicemailAfterHours: 4,
    mix: {
      roof_leak: 4,
      emergency_tarp: 2,
      missing_shingles: 2,
      flashing: 2,
      gutters: 1,
      roof_inspection: 2,
    },
    board: { booked: 4, needs_callback: 1, quote_sent: 2 },
    newestCall: "RC-C1207",
    newestJob: "RC-1643",
  },
};

/** Working days only, because the demo is never set on a weekend or a public holiday. */
function demoDays(from: DayKey, count: number): DayKey[] {
  const days: DayKey[] = [];
  for (let day = from; days.length < count; day = addDays(day, 1)) {
    if (isWorkingDay(day)) days.push(day);
  }
  return days;
}

/**
 * Twenty months: every working day in every season, two year ends, a leap day, four clock changes. Then
 * the weeks after Christmas in the years when Christmas and Boxing Day take a Monday and Tuesday, a
 * Wednesday and Thursday, or a weekend, which is as few office days as a month can have.
 */
const DAYS = [
  ...demoDays("2026-12-01", 420),
  ...["2028", "2029", "2030", "2031", "2032", "2033"].flatMap((year) =>
    demoDays(`${year}-12-20`, 28),
  ),
];

interface Month extends Activity {
  day: DayKey;
}

function monthOf(shop: Shop, day: DayKey): Month {
  const settings = defaultSettings(shop);
  return { day, ...resolveActivity({ shop, settings, ...buildSeed(shop, day) }) };
}

function count(keys: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const key of keys) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}

const pinnedFor = (shop: Shop): Pinned => {
  const pinned = PINNED[shop.id];
  if (!pinned) throw new Error(`Nothing is pinned for ${shop.id}.`);
  return pinned;
};

function expectPinned({ day, calls, jobs }: Month, shop: Shop) {
  const { metrics, voicemailAfterHours, mix } = pinnedFor(shop);
  const summary = summarize(calls);
  const found = Object.fromEntries(
    Object.keys(metrics).map((key) => [key, summary[key as keyof Metrics]]),
  );
  expect(found, day).toEqual(metrics);
  expect(
    calls.filter((call) => call.disposition === "voicemail" && call.afterHours).length,
    day,
  ).toBe(voicemailAfterHours);
  const booked = jobs.filter((job) => job.status === "booked" && !job.rescheduled);
  const issues = booked.map(({ issueId }) =>
    /^no_(heat|cooling)$/.test(issueId) ? "out" : issueId,
  );
  expect(count(issues), day).toEqual(mix);
}

/** Pairs of booked visits that would need one tech in two places. */
function doubleBooked(jobs: readonly ResolvedJob[]): string[] {
  // The arrival window, then an hour and a half inside.
  const until = (job: ResolvedJob) =>
    job.slot ? addMinutes(job.slot.start, job.slot.windowMin + 90) : "";
  const visits = jobs.filter((job) => job.status === "booked" && job.slot && job.techId);
  return visits.flatMap((a, index) =>
    visits
      .slice(index + 1)
      .filter(
        (b) =>
          a.techId === b.techId &&
          (a.slot?.start ?? "") < until(b) &&
          (b.slot?.start ?? "") < until(a),
      )
      .map((b) => `${a.techId}: ${a.id} and ${b.id}`),
  );
}

it("covers what a calendar can throw at it", () => {
  expect(DAYS).toContain("2028-02-29");
  expect(DAYS).toContain("2028-08-03");
  // Eastern standard and daylight time. If the zone did not take, the clock changes were not tested.
  expect(new Date(2027, 0, 1).getTimezoneOffset()).toBe(300);
  expect(new Date(2027, 6, 1).getTimezoneOffset()).toBe(240);
});

describe.each(SHOPS.map((shop) => [shop.shortName, shop] as const))("%s", (_, shop) => {
  const settings = defaultSettings(shop);
  const pinned = pinnedFor(shop);
  let months: Month[];
  beforeAll(() => {
    months = DAYS.map((day) => monthOf(shop, day));
  });

  it("hits the pinned table whatever day the demo is opened", () => {
    for (const month of months) expectPinned(month, shop);
  });

  it("stays inside the 30 days and never runs past 7:42 PM", () => {
    for (const { day, calls, jobs } of months) {
      const first = `${addDays(day, -29)}T00:00:00`;
      const now = `${day}T${DEMO_CLOCK}`;
      expect(
        calls.filter(({ at }) => at < first || at > now).map(({ id }) => id),
        day,
      ).toEqual([]);
      expect(
        jobs.filter((job) => job.createdAt > now).map(({ id }) => id),
        day,
      ).toEqual([]);
    }
  });

  it("numbers calls and jobs in the order they came in", () => {
    const newestNumber = Number(pinned.newestCall.replace(/\D/g, ""));
    for (const { day, calls, jobs } of months) {
      expect(
        calls.every(({ id }, index) => id === `${shop.code}-C${newestNumber - index}`),
        day,
      ).toBe(true);
      // Two calls in the same second would have no order.
      const inOrder = (times: string[]) =>
        times.every((at, i) => i === 0 || at < (times[i - 1] ?? ""));
      expect(inOrder(calls.map(({ at }) => at)), day).toBe(true);
      expect(inOrder(jobs.map(({ createdAt }) => createdAt)), day).toBe(true);
      const numbers = jobs.map(({ id }) => Number(id.slice(shop.code.length + 1)));
      expect(
        numbers.every((number, i) => i === 0 || number < (numbers[i - 1] ?? 0)),
        day,
      ).toBe(true);
      expect([calls[0]?.id, jobs[0]?.id], day).toEqual([pinned.newestCall, pinned.newestJob]);
      // The office writes up jobs too, out of the same book. Without gaps nobody else would be working.
      const span = (numbers[0] ?? 0) - (numbers.at(-1) ?? 0) + 1;
      expect(span - numbers.length, day).toBeGreaterThan(10);
    }
  });

  it("joins every job to its call and back", () => {
    for (const { day, calls, jobs } of months) {
      const byId = new Map(calls.map((call) => [call.id, call]));
      const loose = jobs.filter((job) => {
        const call = byId.get(job.callId);
        return !(
          call?.jobId === job.id &&
          call.result === "job" &&
          call.replied &&
          call.issueId === job.issueId &&
          call.urgency === job.urgency &&
          call.caller.firstName === job.customer &&
          call.caller.area === job.area &&
          call.textBackSec !== null &&
          job.createdAt > call.at
        );
      });
      expect(
        loose.map(({ id }) => id),
        day,
      ).toEqual([]);
      const linked = calls.filter((call) => call.jobId !== null || call.result === "job");
      expect(linked.length, day).toBe(jobs.length);
    }
  });

  it("has nobody in the office on a public holiday, though the phone still rings", () => {
    const { region } = shop;
    const quiet = new Set<string>();
    for (const { day, calls } of months) {
      const onHoliday = calls.filter(({ at }) => holidayOn(at, settings.holidays) !== null);
      expect(
        onHoliday.filter((call) => !call.afterHours).map(({ id }) => id),
        `${region} ${day}`,
      ).toEqual([]);
      // The latest one on a weekday is never blank. A blank Christmas would look like a fault.
      const holidays = Array.from({ length: 30 }, (_, back) => addDays(day, -back)).filter(
        (each) => holidayOn(each, settings.holidays) !== null && !isWeekend(each),
      );
      const [latest] = holidays;
      if (latest && !onHoliday.some(({ at }) => dayOf(at) === latest)) quiet.add(latest);
    }
    expect([...quiet]).toEqual([]);
  });

  it("never needs a tech in two places", () => {
    for (const { day, jobs } of months) expect(doubleBooked(jobs), day).toEqual([]);
  });

  it("books visits the way the shop runs", () => {
    const onCall = new Set(shop.techs.filter((tech) => tech.onCall).map((tech) => tech.id));
    const crew = new Set(shop.techs.map((tech) => tech.id));
    const window = { emergency: 30, same_day: 60, routine: 120 };
    const isRight = (job: ResolvedJob, call: ResolvedCall | undefined): boolean => {
      const { slot, techId, urgency } = job;
      if (job.status !== "booked") return slot === null && techId === null;
      if (!slot || !techId || !job.address || !call) return false;
      if (slot.windowMin !== window[urgency] || slot.start <= job.createdAt) return false;
      if (urgency === "emergency") {
        return onCall.has(techId) && slot.start <= addMinutes(call.at, 150);
      }
      const nextDay = dayOf(slot.start) > dayOf(call.at);
      return (
        crew.has(techId) &&
        !isAfterHours(slot.start, settings) &&
        (urgency === "same_day" || nextDay)
      );
    };
    for (const { day, calls, jobs } of months) {
      const byId = new Map(calls.map((call) => [call.id, call]));
      const wrong = jobs.filter((job) => !isRight(job, byId.get(job.callId)));
      expect(
        wrong.map(({ id, customer }) => `${id} ${customer}`),
        day,
      ).toEqual([]);
    }
  });

  it("alerted the owner whenever a rule says so", () => {
    const { highValueThreshold } = settings.escalation;
    for (const { day, jobs } of months) {
      const missed = jobs.filter(
        (job) =>
          (job.urgency === "emergency" || job.value >= highValueThreshold) && !job.ownerAlerted,
      );
      expect(
        missed.map(({ id }) => id),
        day,
      ).toEqual([]);
    }
  });

  it("opens on the same board every day", () => {
    for (const { day, jobs } of months) {
      const today = jobs.filter(
        (job) => dayOf(job.createdAt) === day || (job.slot && dayOf(job.slot.start) === day),
      );
      expect(count(today.map((job) => job.status)), day).toEqual(pinned.board);
    }
  });

  it("tells a repeat caller’s story in the same order every day", () => {
    // A clock time names a call: no two of a shop's calls share one.
    const stories = ({ calls }: Month) => {
      const byNumber = Map.groupBy(calls, (call) => call.caller.maskedNumber);
      return [...byNumber.values()]
        .filter((group) => group.length > 1)
        .map((group) => group.map(({ at }) => at.slice(11)).join(" then "))
        .sort();
    };
    const [first] = months;
    const expected = first ? stories(first) : [];
    expect(expected.length).toBeGreaterThan(2);
    for (const month of months) expect(stories(month), month.day).toEqual(expected);
  });

  describe.each(["2026-12-16", "2027-07-14"])("read row by row on %s", (day) => {
    const { calls, jobs } = monthOf(shop, day);

    it("never repeats a note", () => {
      const notes = [...calls.map(({ note }) => note), ...jobs.map(({ note }) => note)];
      expect(count(notes)).toEqual(Object.fromEntries(notes.map((note) => [note, 1])));
    });

    it("keeps notes to the house style", () => {
      for (const { note } of [...calls, ...jobs]) {
        expect(note).toMatch(/^[\p{Lu}\d“$].*[^\s]$/u);
        expect(note).not.toMatch(/[—–·→'"{}]|\p{Extended_Pictographic}|lorem|acme/iu);
      }
      // One line in the log, two on a ticket.
      expect(Math.max(...calls.map(({ note }) => note.length))).toBeLessThanOrEqual(65);
      expect(Math.max(...jobs.map(({ note }) => note.length))).toBeLessThanOrEqual(110);
    });

    it("masks every number and gives each its own caller", () => {
      const names = new Map<string, Set<string>>();
      for (const { caller } of calls) {
        expect(caller.maskedNumber).toMatch(/^\d{3}-•••-••\d\d$/);
        const known = names.get(caller.maskedNumber) ?? new Set();
        if (caller.firstName) known.add(caller.firstName);
        names.set(caller.maskedNumber, known);
      }
      expect([...names].filter(([, known]) => known.size > 1)).toEqual([]);
      // Somebody in the log must not turn up again as a brand new caller in the simulator.
      const simulated = scenariosFor(shop, day).map(({ caller }) => caller.maskedNumber);
      expect(simulated.filter((number) => names.has(number))).toEqual([]);
    });

    it("lists only places the shop drives to, apart from the one it turned down", () => {
      const elsewhere = calls.filter(
        ({ caller }) => caller.area !== null && !settings.serviceAreas.includes(caller.area),
      );
      expect(elsewhere.map(({ outcome }) => outcome)).toEqual(["lost"]);
      expect(elsewhere[0]?.note).toContain(elsewhere[0]?.caller.area ?? "nowhere");
    });

    it("texts back in about eight seconds", () => {
      const waits = calls.flatMap(({ textBackSec }) => (textBackSec === null ? [] : [textBackSec]));
      expect(quantile(waits, 0.5)).toBe(8);
      expect(Math.min(...waits)).toBeGreaterThanOrEqual(5);
      expect(Math.max(...waits)).toBeLessThanOrEqual(48);
      const usual = waits.filter((wait) => wait <= 14).length;
      expect(usual / waits.length).toBeGreaterThanOrEqual(0.9);
    });

    it("rings and talks for believable times", () => {
      for (const { disposition, durationSec, id } of calls) {
        const [least, most] = disposition === "answered" ? [30, 600] : [3, 45];
        expect(durationSec, id).toBeGreaterThanOrEqual(least);
        expect(durationSec, id).toBeLessThanOrEqual(most);
      }
    });
  });

  it("is the same every time it is built", () => {
    expect(buildSeed(shop, "2026-12-16")).toEqual(buildSeed(shop, "2026-12-16"));
  });
});

describe("Northline at 7:42 PM", () => {
  it("has a plumber free for the burst pipe, at 8:30 and at 9:15", () => {
    const [shop] = SHOPS;
    if (!shop) throw new Error("There is no first shop.");
    for (const day of DAYS) {
      const [first, second] = offerSlots({
        shop,
        settings: defaultSettings(shop),
        jobs: buildSeed(shop, day).jobs,
        urgency: "emergency",
        issueId: "burst_pipe",
        calledAt: `${day}T19:42:10`,
      });
      expect([first.slot.start, second.slot.start], day).toEqual([
        `${day}T20:30:00`,
        `${day}T21:15:00`,
      ]);
      expect([first.tech?.onCall, second.tech?.onCall], day).toEqual([true, true]);
    }
  });
});

describe("Summit Air’s year", () => {
  const issues = (day: DayKey) => {
    const shop = SHOPS.find(({ id }) => id === "summit");
    if (!shop) throw new Error("There is no HVAC shop.");
    return buildSeed(shop, day).calls.map(({ issueId }) => issueId);
  };

  it("runs furnaces in winter and air conditioners in summer", () => {
    expect(issues("2027-01-20")).toContain("no_heat");
    expect(issues("2027-01-20")).not.toContain("no_cooling");
    expect(issues("2027-07-14")).toContain("no_cooling");
    expect(issues("2027-07-14")).not.toContain("no_heat");
  });

  it("changes over in the middle of a month that crosses the season", () => {
    const { calls } = monthOf(SHOPS[1] as Shop, "2027-05-14");
    for (const { at, issueId } of calls) {
      if (issueId === "no_heat") expect(at < "2027-05-01").toBe(true);
      if (issueId === "no_cooling") expect(at >= "2027-05-01").toBe(true);
    }
  });
});

describe("wherever the browser is", () => {
  afterAll(() => void (process.env.TZ = HOME_ZONE));

  // Months that contain a clock change somewhere: spring and autumn, north and south.
  const days = ["2027-03-19", "2027-04-02", "2027-04-09", "2027-09-10", "2027-10-08", "2027-11-12"];

  it.each(["UTC", "America/Vancouver", "America/Santiago", "Europe/London", "Australia/Sydney"])(
    "keeps the month whole in %s",
    (zone) => {
      process.env.TZ = zone;
      for (const shop of SHOPS) {
        for (const day of days) {
          const month = monthOf(shop, day);
          expectPinned(month, shop);
          expect(doubleBooked(month.jobs), day).toEqual([]);
        }
      }
    },
  );
});

it("has no history for a shop nobody wrote one for", () => {
  const stranger: Shop = { ...(SHOPS[0] as Shop), id: "constructor" };
  expect(buildSeed(stranger, "2026-12-16")).toMatchObject({ calls: [], jobs: [] });
});
