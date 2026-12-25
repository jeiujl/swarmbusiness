import { describe, expect, it } from "vitest";
import { offerSlots, type SlotQuery } from "@/lib/engine";
import { isAfterHours } from "@/lib/hours";
import { addDays, addMinutes, at, dayOf } from "@/lib/time";
import type { Job, WeekHours } from "@/lib/types";
import {
  CLOSED,
  DAY,
  FRIDAY,
  makeJob,
  makeSettings,
  NEVER,
  OPEN,
  SATURDAY,
  shop,
  visit,
  WEEKDAYS,
} from "./fixtures";
import { clashes } from "./invariants";

const settings = makeSettings();

function offer(over: Partial<SlotQuery> = {}) {
  return offerSlots({
    shop,
    settings,
    jobs: [],
    urgency: "emergency",
    issueId: "burst_pipe",
    calledAt: `${DAY}T19:42:10`,
    ...over,
  });
}

/** "8:30 with nl-marco" for both offers, minus the noise. */
const plain = (over: Partial<SlotQuery> = {}) =>
  offer(over).map(({ slot, tech }) => `${slot.start.slice(5, 16)} ${tech?.id ?? "nobody"}`);

describe("emergencies", () => {
  it("start 45 minutes out on the half hour, then 45 minutes later", () => {
    expect(plain()).toEqual(["12-23T20:30 nl-marco", "12-23T21:15 nl-marco"]);
    expect(plain({ calledAt: `${DAY}T12:20:15` })).toEqual([
      "12-23T13:30 nl-marco",
      "12-23T14:15 nl-marco",
    ]);
    expect(plain({ calledAt: `${DAY}T10:15:00` })[0]).toBe("12-23T11:00 nl-marco");
    expect(plain({ calledAt: `${DAY}T10:15:01` })[0]).toBe("12-23T11:30 nl-marco");
  });

  it("ignore business hours and roll past midnight", () => {
    expect(plain({ calledAt: `${DAY}T23:40:00` })).toEqual([
      "12-24T00:30 nl-marco",
      "12-24T01:15 nl-marco",
    ]);
    expect(plain({ calledAt: `${SATURDAY}T15:00:00` })[0]).toBe("12-26T16:00 nl-marco");
  });

  it("go to on-call techs only", () => {
    const busy = [visit("nl-marco", `${DAY}T20:00:00`), visit("nl-devon", `${DAY}T20:00:00`)];
    for (const { tech } of offer({ jobs: busy })) expect(tech?.onCall).toBe(true);
  });

  it("fall back to the day crew when nobody is on call", () => {
    const techs = shop.techs.map((tech) => ({ ...tech, onCall: false }));
    expect(plain({ shop: { ...shop, techs } })).toEqual([
      "12-24T08:00 nl-marco",
      "12-24T10:00 nl-marco",
    ]);
  });

  it("promise a tight window", () => {
    expect(offer().map(({ slot }) => slot.windowMin)).toEqual([30, 30]);
    expect(offer({ urgency: "same_day" })[0].slot.windowMin).toBe(60);
    expect(offer({ urgency: "routine" })[0].slot.windowMin).toBe(120);
  });
});

describe("same day", () => {
  const today = (calledAt: string, over: Partial<SlotQuery> = {}) =>
    plain({ urgency: "same_day", calledAt, ...over }).map((slot) => slot.slice(0, 11));

  it("means today while two hours are left", () => {
    expect(today(`${DAY}T10:18:32`)).toEqual(["12-23T11:30", "12-23T13:30"]);
    expect(today(`${DAY}T16:00:00`)).toEqual(["12-23T17:00", "12-24T08:00"]);
  });

  it("means the next opening once it is too late or the shop is shut", () => {
    expect(today(`${DAY}T16:00:01`)).toEqual(["12-24T08:00", "12-24T10:00"]);
    expect(today(`${DAY}T06:30:00`)).toEqual(["12-23T08:00", "12-23T10:00"]);
    expect(today(`${DAY}T21:00:00`)).toEqual(["12-24T08:00", "12-24T10:00"]);
    expect(today(`${FRIDAY}T19:00:00`)).toEqual(["12-28T08:00", "12-28T10:00"]);
  });

  it("does not run past closing on a short day", () => {
    const short = { ...OPEN, from: "09:00", to: "10:30" };
    const hours: WeekHours = [CLOSED, OPEN, OPEN, OPEN, short, OPEN, CLOSED];
    expect(today(`${DAY}T19:00:00`, { settings: { hours, holidays: null } })).toEqual([
      "12-24T09:00",
      "12-25T08:00",
    ]);
  });
});

describe("routine", () => {
  const routine = (over: Partial<SlotQuery> = {}) =>
    plain({ urgency: "routine", ...over }).map((slot) => slot.slice(0, 11));

  it("is 10 the next open day and 1 the open day after", () => {
    expect(routine()).toEqual(["12-24T10:00", "12-25T13:00"]);
    expect(routine({ calledAt: `${FRIDAY}T09:00:00` })).toEqual(["12-28T10:00", "12-29T13:00"]);
  });

  it("stays inside business hours whatever they are", () => {
    const evenings = { open: true, from: "15:00", to: "22:00" };
    const hours = [CLOSED, evenings, evenings, evenings, evenings, evenings, CLOSED] as WeekHours;
    expect(routine({ settings: { hours, holidays: null } })).toEqual([
      "12-24T15:00",
      "12-25T15:00",
    ]);
  });

  it("skips a public holiday, unless the shop works through it", () => {
    const thursday = { calledAt: "2026-12-24T19:00:00" };
    const ontario = { settings: { hours: WEEKDAYS, holidays: "ON" } } as const;
    expect(routine(thursday)).toEqual(["12-25T10:00", "12-28T13:00"]);
    expect(routine({ ...thursday, ...ontario })).toEqual(["12-28T10:00", "12-29T13:00"]);
  });

  it("only knows one open day a week if that is all there is", () => {
    const hours: WeekHours = [CLOSED, OPEN, CLOSED, CLOSED, CLOSED, CLOSED, CLOSED];
    expect(routine({ settings: { hours, holidays: null } })).toEqual([
      "12-28T10:00",
      "01-04T13:00",
    ]);
  });
});

describe("the right person", () => {
  const first = (issueId: string | null, over: Partial<SlotQuery> = {}) =>
    offer({ urgency: "routine", issueId, ...over })[0].tech?.id;

  it("sends the drain technician to drains and the installer to installs", () => {
    expect(first("clogged_drain")).toBe("nl-priti");
    expect(first("fixture_install")).toBe("nl-owen");
  });

  it("keeps on-call techs free by asking the day crew first", () => {
    const techs = [
      { id: "a", name: "Ana B.", role: "Service plumber", onCall: true },
      { id: "b", name: "Bo C.", role: "Service plumber", onCall: false },
    ];
    expect(first("toilet", { shop: { ...shop, techs } })).toBe("b");
  });

  it("does not send an estimator to patch a roof unless there is nobody else", () => {
    const wes = { id: "wes", name: "Wes H.", role: "Estimator", onCall: false };
    const anton = { id: "anton", name: "Anton V.", role: "Repair crew lead", onCall: true };
    const roofers = { ...shop, techs: [wes, anton] };
    expect(first("missing_shingles", { shop: roofers })).toBe("anton");
    expect(first("roof_inspection", { shop: roofers })).toBe("wes");
    expect(first("missing_shingles", { shop: { ...shop, techs: [wes] } })).toBe("wes");

    // A busy crew means a later time, not an estimator with a nail gun.
    const out = [visit("anton", "2026-12-24T10:00:00", 120)];
    const [offered] = offer({
      shop: roofers,
      urgency: "routine",
      issueId: "missing_shingles",
      jobs: out,
    });
    expect(offered).toMatchObject({ tech: anton, slot: { start: "2026-12-24T13:30:00" } });
  });

  it("puts one name to both times when somebody can do either", () => {
    // Marco could still take 8:30, but not 9:15.
    const jobs = [visit("nl-marco", `${DAY}T22:45:00`)];
    expect(plain({ jobs })).toEqual(["12-23T20:30 nl-devon", "12-23T21:15 nl-devon"]);
  });

  it("asks somebody else when the best fit is taken", () => {
    const busy = [visit("nl-priti", "2026-12-24T10:00:00", 120)];
    expect(first("clogged_drain", { jobs: busy })).not.toBe("nl-priti");
  });
});

describe("nobody is ever in two places", () => {
  it("counts the arrival window and the work after it", () => {
    // Out from 6:30 PM with a 30 minute window and 90 minutes of work: free again at 8:30 sharp.
    expect(plain({ jobs: [visit("nl-marco", `${DAY}T18:30:00`, 30)] })[0]).toBe(
      "12-23T20:30 nl-marco",
    );
    expect(plain({ jobs: [visit("nl-marco", `${DAY}T18:45:00`, 30)] })[0]).toBe(
      "12-23T20:30 nl-devon",
    );
    // A visit later in the evening counts as well.
    expect(plain({ jobs: [visit("nl-marco", `${DAY}T22:00:00`, 30)] })[0]).toBe(
      "12-23T20:30 nl-devon",
    );
  });

  it("only counts visits that are going to happen", () => {
    const taken = visit("nl-marco", `${DAY}T20:30:00`);
    const idle: Job[] = [
      { ...taken, status: "lost" },
      { ...taken, status: "needs_callback" },
      { ...taken, status: "quote_sent" },
      { ...taken, slot: null },
      { ...taken, techId: null },
    ];
    expect(plain({ jobs: idle })[0]).toBe("12-23T20:30 nl-marco");
  });

  it("moves to the next possible time when everybody is out", () => {
    const jobs = shop.techs.flatMap((tech) => [
      visit(tech.id, "2026-12-24T08:00:00", 120),
      visit(tech.id, "2026-12-24T12:00:00", 60),
    ]);
    expect(plain({ urgency: "routine", issueId: "toilet", jobs })).toEqual([
      "12-24T14:30 nl-marco",
      "12-25T13:00 nl-marco",
    ]);
  });

  it("leaves the job without a tech when the crew is booked solid", () => {
    const jobs: Job[] = [];
    for (let day = DAY; day <= "2027-01-31"; day = addDays(day, 1)) {
      for (const tech of shop.techs) {
        for (const hour of ["00", "03", "06", "09", "12", "15", "18", "21"]) {
          jobs.push(visit(tech.id, `${day}T${hour}:00:00`, 120));
        }
      }
    }
    expect(plain({ jobs })).toEqual(["12-23T20:30 nobody", "12-23T21:15 nobody"]);
    expect(plain({ jobs, urgency: "routine" })).toEqual([
      "12-24T10:00 nobody",
      "12-25T13:00 nobody",
    ]);
  });

  it("holds for any hour of any day with a busy board", () => {
    for (const day of [DAY, "2026-12-24", FRIDAY, SATURDAY, "2026-12-27"]) {
      for (let minute = 0; minute < 24 * 60; minute += 47) {
        const calledAt = addMinutes(at(day, "00:00"), minute);
        for (const urgency of ["emergency", "same_day", "routine"] as const) {
          const jobs = shop.techs.map((tech, index) =>
            visit(tech.id, addMinutes(calledAt, 40 + index * 25), 60),
          );
          const [a, b] = offer({ calledAt, urgency, jobs });
          expect(a.slot.start > calledAt).toBe(true);
          expect(b.slot.start > a.slot.start).toBe(true);
          for (const { slot, tech } of [a, b]) {
            expect(tech).not.toBeNull();
            const job = makeJob({ callId: "new", techId: tech?.id ?? null, slot });
            expect(clashes(job, jobs)).toEqual([]);
            if (urgency !== "emergency") expect(isAfterHours(slot.start, settings)).toBe(false);
          }
        }
      }
    }
  });
});

describe("Christmas Eve", () => {
  const eve = { settings: { hours: WEEKDAYS, holidays: "ON" } } as const;

  it("changes nothing for an emergency", () => {
    expect(plain({ ...eve, calledAt: "2026-12-24T19:42:10" })).toEqual([
      "12-24T20:30 nl-marco",
      "12-24T21:15 nl-marco",
    ]);
    expect(plain({ ...eve, calledAt: `${FRIDAY}T11:00:00` })).toEqual([
      "12-25T12:00 nl-marco",
      "12-25T12:45 nl-marco",
    ]);
  });

  it("puts everything else after the holiday and the weekend", () => {
    const soon = plain({ ...eve, urgency: "same_day", calledAt: "2026-12-24T19:42:10" });
    expect(soon.map((slot) => slot.slice(0, 11))).toEqual(["12-28T08:00", "12-28T10:00"]);
  });
});

describe("a shop with no office hours", () => {
  it("still sends people out in the daytime", () => {
    const never = { settings: { hours: NEVER, holidays: null } };
    expect(plain(never)).toEqual(["12-23T20:30 nl-marco", "12-23T21:15 nl-marco"]);
    const starts = plain({ ...never, urgency: "routine", calledAt: `${SATURDAY}T11:00:00` });
    expect(starts.map((slot) => slot.slice(0, 11))).toEqual(["12-27T10:00", "12-28T13:00"]);
    expect(dayOf(offer({ ...never, urgency: "same_day" })[0].slot.start)).toBe("2026-12-24");
  });
});
