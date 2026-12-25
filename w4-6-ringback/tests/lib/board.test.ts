import { describe, expect, it } from "vitest";
import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import {
  boardDays,
  boardFor,
  bookAt,
  dayBeside,
  dayToShow,
  isOnBoard,
  jobsInTheWay,
  movedLine,
  moveTo,
  suggestSlots,
  timeProblem,
  undoOf,
  visitsOn,
  worthLine,
} from "@/lib/board";
import { isFree } from "@/lib/engine";
import { resolveActivity } from "@/lib/resolve";
import { addDays } from "@/lib/time";
import type { Job, JobPatch, ResolvedJob } from "@/lib/types";
import { DAY, FRIDAY, makeJob, makeSettings, shop } from "../engine/fixtures";

const settings = makeSettings();
const THURSDAY = addDays(DAY, 1);
const EVENING = `${DAY}T19:42:00`;

/** Jobs as a screen reads them. */
function resolved(...jobs: Partial<Job>[]): ResolvedJob[] {
  return resolveActivity({ shop, settings, calls: [], jobs: jobs.map(makeJob) }).jobs;
}

const slot = (start: string, windowMin = 60) => ({ start, windowMin });
const ids = (jobs: readonly ResolvedJob[]) => jobs.map(({ id }) => id);

function lanes(jobs: readonly ResolvedJob[], day = DAY, today = DAY) {
  return Object.fromEntries(
    boardFor({ jobs, day, today }).map((lane) => [lane.status, ids(lane.jobs)]),
  );
}

describe("what is on a day’s board", () => {
  it("holds what came in that day and what runs that day", () => {
    const [job] = resolved({
      createdAt: `${DAY}T19:44:00`,
      slot: slot(`${FRIDAY}T10:00:00`),
    }) as [ResolvedJob];
    expect(isOnBoard(job, DAY)).toBe(true);
    expect(isOnBoard(job, THURSDAY)).toBe(false);
    expect(isOnBoard(job, FRIDAY)).toBe(true);
  });

  it.each([
    ["northline", { booked: 4, needs_callback: 2, quote_sent: 1, lost: 1 }],
    ["summit", { booked: 4, needs_callback: 1, quote_sent: 1, lost: 1 }],
    ["redcedar", { booked: 4, needs_callback: 1, quote_sent: 2, lost: 0 }],
  ])("opens %s on the board every demo starts from", (id, expected) => {
    const seeded = SHOPS.find((candidate) => candidate.id === id);
    if (!seeded) throw new Error(`No shop called ${id}`);
    for (const day of [DAY, "2026-12-18", "2027-07-14"]) {
      const { jobs } = resolveActivity({
        shop: seeded,
        settings: defaultSettings(seeded),
        ...buildSeed(seeded, day),
      });
      const counts = boardFor({ jobs, day, today: day }).map((lane) => [
        lane.status,
        lane.jobs.length,
      ]);
      expect(Object.fromEntries(counts), day).toEqual(expected);
    }
  });

  it("always has four lanes, in the order work goes", () => {
    expect(boardFor({ jobs: [], day: DAY, today: DAY })).toEqual([
      { status: "booked", jobs: [], worth: 0 },
      { status: "needs_callback", jobs: [], worth: 0 },
      { status: "quote_sent", jobs: [], worth: 0 },
      { status: "lost", jobs: [], worth: 0 },
    ]);
  });

  it("adds up the tickets in a lane, hand-set prices included", () => {
    const jobs = resolved(
      { id: "A", issueId: "burst_pipe" },
      { id: "B", issueId: "water_heater", valueOverride: 2100 },
      { id: "C", issueId: "clogged_drain", status: "lost", slot: null, techId: null },
    );
    const [booked, , , lost] = boardFor({ jobs, day: DAY, today: DAY });
    expect(booked?.worth).toBe(650 + 2100);
    expect(lost?.worth).toBe(285);
  });

  it.each([
    ["booked", "$3,335 on the books"],
    ["needs_callback", "$3,335 waiting on a call"],
    ["quote_sent", "$3,335 quoted"],
    ["lost", "$3,335 got away"],
  ] as const)("says what %s money is", (status, words) => {
    const jobs = resolved({ status });
    expect(worthLine({ status, jobs, worth: 3335 })).toBe(words);
    expect(worthLine({ status, jobs: [], worth: 0 })).toBe(words.replace("$3,335", "Nothing"));
  });
});

describe("the order within a lane", () => {
  const visits = resolved(
    { id: "MORNING", slot: slot(`${DAY}T08:00:00`) },
    { id: "TONIGHT", slot: slot(`${DAY}T20:30:00`) },
    { id: "NOON", slot: slot(`${DAY}T12:00:00`) },
  );

  it("puts tonight on top of today’s booked lane", () => {
    expect(lanes(visits).booked).toEqual(["TONIGHT", "NOON", "MORNING"]);
  });

  it("reads an earlier day the same way", () => {
    expect(lanes(visits, DAY, FRIDAY).booked).toEqual(["TONIGHT", "NOON", "MORNING"]);
  });

  it("starts a day still to come at its first visit", () => {
    expect(lanes(visits, DAY, addDays(DAY, -1)).booked).toEqual(["MORNING", "NOON", "TONIGHT"]);
  });

  it("calls back the most urgent first, then whoever has waited longest", () => {
    const waiting = { status: "needs_callback", slot: null, techId: null } as const;
    const jobs = resolved(
      { ...waiting, id: "ROUTINE", urgency: "routine", createdAt: `${DAY}T08:00:00` },
      { ...waiting, id: "LATER", urgency: "same_day", createdAt: `${DAY}T15:00:00` },
      { ...waiting, id: "SOONER", urgency: "same_day", createdAt: `${DAY}T09:00:00` },
      { ...waiting, id: "FLOOD", urgency: "emergency", createdAt: `${DAY}T18:00:00` },
    );
    expect(lanes(jobs).needs_callback).toEqual(["FLOOD", "SOONER", "LATER", "ROUTINE"]);
  });

  it.each(["quote_sent", "lost"] as const)("puts the newest first in %s", (status) => {
    const jobs = resolved(
      { id: "OLD", status, slot: null, techId: null, createdAt: `${DAY}T08:00:00` },
      { id: "NEW", status, slot: null, techId: null, createdAt: `${DAY}T15:00:00` },
    );
    expect(lanes(jobs)[status]).toEqual(["NEW", "OLD"]);
  });
});

describe("filters", () => {
  const jobs = resolved(
    { id: "A", urgency: "emergency", techId: "nl-marco" },
    { id: "B", urgency: "routine", techId: "nl-marco" },
    { id: "C", urgency: "emergency", status: "needs_callback", slot: null, techId: null },
  );
  const shown = (filter: { emergenciesOnly: boolean; techId: string | null }) =>
    boardFor({ jobs, day: DAY, today: DAY, filter })
      .flatMap((lane) => ids(lane.jobs))
      .sort();

  it("keeps emergencies in every lane", () => {
    expect(shown({ emergenciesOnly: true, techId: null })).toEqual(["A", "C"]);
  });

  it("keeps one tech’s visits", () => {
    expect(shown({ emergenciesOnly: false, techId: "nl-marco" })).toEqual(["A", "B"]);
    expect(shown({ emergenciesOnly: true, techId: "nl-marco" })).toEqual(["A"]);
    expect(shown({ emergenciesOnly: false, techId: "nl-owen" })).toEqual([]);
  });

  it("adds up only what is shown", () => {
    const [booked] = boardFor({
      jobs,
      day: DAY,
      today: DAY,
      filter: { emergenciesOnly: true, techId: null },
    });
    expect(booked?.worth).toBe(285);
  });

  it("lists what a tech has on one day in the order it happens", () => {
    const day = resolved(
      { id: "LATE", techId: "nl-marco", slot: slot(`${DAY}T15:00:00`) },
      { id: "EARLY", techId: "nl-marco", slot: slot(`${DAY}T08:00:00`) },
      { id: "TOMORROW", techId: "nl-marco", slot: slot(`${THURSDAY}T08:00:00`) },
      { id: "SOMEONE", techId: "nl-devon", slot: slot(`${DAY}T09:00:00`) },
    );
    expect(ids(visitsOn(day, "nl-marco", DAY))).toEqual(["EARLY", "LATE"]);
    expect(visitsOn(day, "nl-owen", DAY)).toEqual([]);
  });
});

describe("turning the pages", () => {
  const jobs = resolved(
    {
      id: "OLD",
      createdAt: `${addDays(DAY, -3)}T09:00:00`,
      slot: slot(`${addDays(DAY, -3)}T11:00:00`),
    },
    { id: "AHEAD", createdAt: `${DAY}T09:00:00`, slot: slot(`${addDays(DAY, 6)}T10:00:00`) },
    { id: "SOONER", createdAt: `${DAY}T09:00:00`, slot: slot(`${addDays(DAY, 2)}T10:00:00`) },
    { id: "SAME", createdAt: `${DAY}T09:00:00`, slot: slot(`${addDays(DAY, 2)}T13:00:00`) },
  );
  const days = boardDays(jobs, DAY);

  it("goes back through every day and ahead only to days with a visit", () => {
    expect(days).toEqual([
      addDays(DAY, -3),
      addDays(DAY, -2),
      addDays(DAY, -1),
      DAY,
      addDays(DAY, 2),
      addDays(DAY, 6),
    ]);
  });

  it("still has today when there is nothing at all", () => {
    expect(boardDays([], DAY)).toEqual([DAY]);
  });

  it("steps to the nearest page and stops at the ends", () => {
    expect(dayBeside(days, DAY, -1)).toBe(addDays(DAY, -1));
    expect(dayBeside(days, DAY, 1)).toBe(addDays(DAY, 2));
    expect(dayBeside(days, addDays(DAY, -3), -1)).toBeNull();
    expect(dayBeside(days, addDays(DAY, 6), 1)).toBeNull();
  });

  it("finds its way from a day whose last visit was just moved", () => {
    const gone = addDays(DAY, 4);
    expect(dayBeside(days, gone, -1)).toBe(addDays(DAY, 2));
    expect(dayBeside(days, gone, 1)).toBe(addDays(DAY, 6));
  });

  it("opens a linked job on today’s page when it is there, and on its own day when it is not", () => {
    const [old, ahead] = [
      jobs.find(({ id }) => id === "OLD"),
      jobs.find(({ id }) => id === "AHEAD"),
    ];
    if (!old || !ahead) throw new Error("Both jobs should be there.");
    expect(dayToShow(old, DAY)).toBe(addDays(DAY, -3));
    expect(dayToShow(ahead, DAY)).toBe(DAY);
    expect(dayToShow(ahead, THURSDAY)).toBe(addDays(DAY, 6));
    expect(dayToShow({ createdAt: old.createdAt, slot: null }, DAY)).toBe(addDays(DAY, -3));
  });
});

describe("moving a job", () => {
  const booked = makeJob({
    id: "NL-4129",
    techId: "nl-devon",
    slot: slot(`${DAY}T20:30:00`, 30),
    urgency: "emergency",
    note: "Pit is filling.",
  });
  const after = (patch: JobPatch): ResolvedJob => {
    const [job] = resolveActivity({
      shop,
      settings,
      calls: [],
      jobs: [booked],
      patches: { [booked.id]: patch },
    }).jobs;
    if (!job) throw new Error("The job went missing.");
    return job;
  };

  it.each(["needs_callback", "quote_sent", "lost"] as const)(
    "gives up the slot and frees the tech on the way to %s",
    (status) => {
      const moved = after(moveTo(status));
      expect(moved).toMatchObject({ status, slot: null, techId: null, techName: null });
      expect(isFree("nl-devon", slot(`${DAY}T20:30:00`, 30), [moved])).toBe(true);
    },
  );

  it("books with a time and a person", () => {
    const patch = bookAt(slot(`${THURSDAY}T08:00:00`), "nl-owen");
    expect(after(patch)).toMatchObject({
      status: "booked",
      slot: slot(`${THURSDAY}T08:00:00`),
      techName: "Owen B.",
    });
  });

  it("undoes to exactly what was there", () => {
    const [before] = resolved(booked) as [ResolvedJob];
    const patch = moveTo("lost");
    const undone = after({ ...patch, ...undoOf(before, patch) });
    expect(undone).toEqual(before);
  });

  it("leaves alone what the move did not touch", () => {
    const patch = moveTo("lost");
    expect(undoOf(booked, patch)).toEqual({
      status: "booked",
      slot: booked.slot,
      techId: "nl-devon",
    });
  });
});

describe("saying what happened to a ticket", () => {
  const said = (job: Partial<Job>, patch: JobPatch, day = DAY) => {
    const [before] = resolved({ id: "NL-1", ...job }) as [ResolvedJob];
    return movedLine({ job: before, patch, day, now: EVENING, shop });
  };
  const waiting = { status: "needs_callback", slot: null, techId: null } as const;

  it("names the lane", () => {
    expect(said(waiting, moveTo("lost"))).toBe("NL-1 moved to Lost");
    expect(said(waiting, moveTo("quote_sent"))).toBe("NL-1 moved to Quote sent");
  });

  it("names the time and the tech of a booking", () => {
    const tonight = bookAt(slot(`${DAY}T20:30:00`), "nl-marco");
    expect(said(waiting, tonight)).toBe("NL-1 booked for 8:30 PM tonight with Marco D.");
    const visit = { slot: slot(`${DAY}T16:00:00`), techId: "nl-priti" };
    expect(said(visit, bookAt(slot(`${FRIDAY}T10:00:00`), "nl-owen"))).toBe(
      "NL-1 changed to 10:00 AM Friday with Owen B.",
    );
  });

  it("says where to look when the ticket leaves the page", () => {
    // Called in on Monday the 21st for a visit today. Without the visit it is Monday's again.
    const visit = { createdAt: "2026-12-21T10:00:00", slot: slot(`${DAY}T16:00:00`) };
    expect(said(visit, moveTo("needs_callback"))).toBe(
      "NL-1 moved to Needs callback, on the board for Mon Dec 21",
    );
    expect(said(visit, moveTo("needs_callback"), "2026-12-21")).toBe(
      "NL-1 moved to Needs callback",
    );
  });
});

describe("a time that has passed", () => {
  const morning = `${DAY}T08:00:00`;

  it("cannot be booked", () => {
    expect(timeProblem(morning, { current: null, now: EVENING })).toMatch(/has passed/);
    expect(timeProblem(EVENING, { current: null, now: EVENING })).toMatch(/has passed/);
    expect(timeProblem(`${DAY}T19:43:00`, { current: null, now: EVENING })).toBeNull();
  });

  it("can be kept by the visit that has it, so its tech can still be put right", () => {
    expect(timeProblem(morning, { current: slot(morning), now: EVENING })).toBeNull();
    expect(timeProblem(`${DAY}T09:00:00`, { current: slot(morning), now: EVENING })).not.toBeNull();
  });
});

describe("finding a time", () => {
  const emergency = { urgency: "emergency", issueId: "burst_pipe" } as const;

  it("offers the two best times from now", () => {
    const [job] = resolved({
      ...emergency,
      status: "needs_callback",
      slot: null,
      techId: null,
    }) as [ResolvedJob];
    const offers = suggestSlots({ job, shop, settings, jobs: [job], now: EVENING });
    expect(offers.map(({ slot: { start }, tech }) => [start, tech?.name])).toEqual([
      [`${DAY}T20:30:00`, "Marco D."],
      [`${DAY}T21:15:00`, "Marco D."],
    ]);
  });

  it("does not let a visit stand in its own way", () => {
    const [job] = resolved({
      ...emergency,
      techId: "nl-marco",
      slot: slot(`${DAY}T20:30:00`, 30),
    }) as [ResolvedJob];
    const [first] = suggestSlots({ job, shop, settings, jobs: [job], now: EVENING });
    expect(first).toMatchObject({ slot: { start: `${DAY}T20:30:00` }, tech: { id: "nl-marco" } });
  });

  it("names the visit a tech would still be on", () => {
    const jobs = resolved(
      { id: "BUSY", techId: "nl-marco", slot: slot(`${DAY}T20:00:00`, 30) },
      { id: "DONE", techId: "nl-marco", slot: slot(`${DAY}T13:00:00`) },
      { id: "OTHER", techId: "nl-devon", slot: slot(`${DAY}T20:00:00`, 30) },
      { id: "GONE", techId: "nl-marco", status: "lost", slot: slot(`${DAY}T20:30:00`, 30) },
    );
    const wanted = { techId: "nl-marco", slot: slot(`${DAY}T20:30:00`, 30), jobs };
    expect(ids(jobsInTheWay({ ...wanted, exceptId: "NEW" }))).toEqual(["BUSY"]);
    expect(jobsInTheWay({ ...wanted, exceptId: "BUSY" })).toEqual([]);
    expect(ids(jobsInTheWay({ ...wanted, techId: "nl-devon", exceptId: "NEW" }))).toEqual([
      "OTHER",
    ]);
  });

  it("lists every visit in the way, first one first", () => {
    const jobs = resolved(
      { id: "SECOND", techId: "nl-marco", slot: slot(`${DAY}T21:30:00`, 30) },
      { id: "FIRST", techId: "nl-marco", slot: slot(`${DAY}T19:30:00`, 30) },
    );
    const inTheWay = jobsInTheWay({
      techId: "nl-marco",
      slot: slot(`${DAY}T20:30:00`, 30),
      jobs,
      exceptId: "NEW",
    });
    expect(ids(inTheWay)).toEqual(["FIRST", "SECOND"]);
  });
});
