import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { jobValue, resolveActivity } from "@/lib/resolve";
import type {
  CallEvent,
  Job,
  JobPatch,
  RecoveryOutcome,
  Shop,
  ShopSettings,
  TrackStage,
  WeekHours,
} from "@/lib/types";

const shop = SHOPS[0] as Shop;
/** Open Monday to Friday, 8 to 6. */
const settings = defaultSettings(shop);

/** Wednesday, on a job. */
const NOON = "2026-12-23T12:00:00";
/** Wednesday, after closing. */
const EVENING = "2026-12-23T19:00:00";

function call(id: string, over: Partial<CallEvent> = {}): CallEvent {
  return {
    id,
    shopId: shop.id,
    at: EVENING,
    disposition: "missed",
    caller: { firstName: "Priya", maskedNumber: "416-•••-••27", area: "East York" },
    issueId: "clogged_drain",
    urgency: "same_day",
    durationSec: 24,
    textBackSec: 8,
    replied: true,
    result: "job",
    jobId: null,
    note: "Kitchen sink backing up",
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
    address: "31 Gatesmoor Ave",
    slot: { start: "2026-12-24T08:00:00", windowMin: 60 },
    techId: "nl-priti",
    note: "Kitchen sink backing up",
    rescheduled: false,
    ownerAlerted: false,
    valueOverride: null,
    source: "seed",
    ...over,
  };
}

function resolve(
  calls: readonly CallEvent[],
  jobs: readonly Job[] = [],
  over: { settings?: ShopSettings; patches?: Record<string, JobPatch> } = {},
) {
  return resolveActivity({ shop, settings, calls, jobs, ...over });
}

/** One call and its job, resolved. */
function resolvePair(theCall: Partial<CallEvent>, theJob: Partial<Job>, patch?: JobPatch) {
  const { calls, jobs } = resolve(
    [call("c1", { jobId: "j1", ...theCall })],
    [job("j1", "c1", theJob)],
    patch ? { patches: { j1: patch } } : {},
  );
  const [only] = calls;
  const [ticket] = jobs;
  if (!only || !ticket) throw new Error("Nothing came back.");
  return { call: only, job: ticket };
}

const nameOf = (techId: string) => shop.techs.find(({ id }) => id === techId)?.name ?? "nobody";
const closedAllWeek = settings.hours.map((day) => ({ ...day, open: false })) as WeekHours;

function freeze<Value>(value: Value): Value {
  if (typeof value === "object" && value !== null) Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

describe("what a job is worth", () => {
  const priced = { ...settings, jobValues: { clogged_drain: 310, toilet: 0 } };

  it("takes a hand-set price first, then Settings, then the catalogue", () => {
    expect(jobValue({ issueId: "clogged_drain", valueOverride: 500 }, priced)).toBe(500);
    expect(jobValue({ issueId: "clogged_drain", valueOverride: null }, priced)).toBe(310);
    expect(jobValue({ issueId: "burst_pipe", valueOverride: null }, priced)).toBe(650);
    expect(jobValue({ issueId: "haunted_boiler", valueOverride: null }, priced)).toBe(0);
  });

  it("takes a price of zero at its word", () => {
    expect(jobValue({ issueId: "clogged_drain", valueOverride: 0 }, priced)).toBe(0);
    expect(jobValue({ issueId: "toilet", valueOverride: null }, priced)).toBe(0);
  });

  it("puts the same figure on the call and on the job", () => {
    const { call: priya, job: ticket } = resolvePair({}, { valueOverride: 480 });
    expect(ticket.value).toBe(480);
    expect(priya.value).toBe(480);
    expect(priya.job).toBe(ticket);
    expect(resolve([call("c1")]).calls[0]?.value).toBeNull();
  });
});

describe("business hours", () => {
  it("sorts a missed call by the hours in Settings", () => {
    const calls = [call("day", { at: NOON }), call("night", { at: EVENING })];
    const types = (over: Partial<ShopSettings>) =>
      Object.fromEntries(
        resolve(calls, [], { settings: { ...settings, ...over } }).calls.map((one) => [
          one.id,
          [one.type, one.afterHours],
        ]),
      );
    expect(types({})).toEqual({
      day: ["missed_on_job", false],
      night: ["missed_after_hours", true],
    });
    const late = settings.hours.map((day) => ({ ...day, to: "21:00" })) as WeekHours;
    expect(types({ hours: late }).night).toEqual(["missed_on_job", false]);
    expect(types({ hours: closedAllWeek }).day).toEqual(["missed_after_hours", true]);
  });

  it("opens on the minute and closes on the minute", () => {
    const typeAt = (clock: string) =>
      resolve([call("c1", { at: `2026-12-23T${clock}` })]).calls[0]?.type;
    expect(typeAt("07:59:59")).toBe("missed_after_hours");
    expect(typeAt("08:00:00")).toBe("missed_on_job");
    expect(typeAt("17:59:59")).toBe("missed_on_job");
    expect(typeAt("18:00:00")).toBe("missed_after_hours");
  });

  it("keeps the type of a call that was not simply missed", () => {
    for (const disposition of ["answered", "voicemail", "spam"] as const) {
      const [one] = resolve([call("c1", { disposition, at: NOON })]).calls;
      expect(one).toMatchObject({ type: disposition, afterHours: false });
    }
  });

  it("goes by when the phone rang, not by when the job was written up", () => {
    const late = resolvePair({ at: "2026-12-23T17:58:00" }, { createdAt: "2026-12-23T18:04:00" });
    expect(late.job.afterHours).toBe(false);
    const early = resolvePair({ at: "2026-12-23T07:57:00" }, { createdAt: "2026-12-23T08:01:00" });
    expect(early.job.afterHours).toBe(true);
  });
});

describe("how a call ended", () => {
  it("defers to the job", () => {
    for (const status of ["booked", "needs_callback", "quote_sent", "lost"] as const) {
      expect(resolvePair({}, { status }).call.outcome).toBe(status);
    }
  });

  it("speaks for itself when there is no job", () => {
    const results = ["answered", "no_reply", "wrong_number", "opted_out", "screened"] as const;
    for (const result of results) {
      const outcome: RecoveryOutcome | undefined = resolve([call("c1", { result })]).calls[0]
        ?.outcome;
      expect(outcome).toBe(result);
    }
  });

  it("asks for a call back when the job has gone missing", () => {
    const [orphan] = resolve([call("c1", { jobId: "j-gone" })]).calls;
    expect(orphan).toMatchObject({ outcome: "needs_callback", job: null, value: null });
  });
});

describe("the recovery track", () => {
  const cases: [name: string, over: Partial<CallEvent>, stage: TrackStage | null][] = [
    ["answered", { disposition: "answered", textBackSec: null, replied: false }, null],
    ["spam", { disposition: "spam", textBackSec: null, replied: false }, null],
    ["a landline nobody could text", { textBackSec: null, replied: false }, "missed"],
    ["silence", { replied: false, result: "no_reply" }, "texted"],
    ["a voicemail that got a text", { disposition: "voicemail", replied: false }, "texted"],
    ["a wrong number", { result: "wrong_number" }, "replied"],
  ];

  it.each(cases)("stops in the right place for %s", (_, over, stage) => {
    expect(resolve([call("c1", over)]).calls[0]?.stage).toBe(stage);
  });

  it("lights the last lamp only for a booking", () => {
    expect(resolvePair({}, { status: "booked" }).call.stage).toBe("resolved");
    for (const status of ["needs_callback", "quote_sent", "lost"] as const) {
      expect(resolvePair({}, { status }).call.stage).toBe("qualified");
    }
  });
});

describe("board edits", () => {
  it("move the log along with the board", () => {
    const edited = resolvePair(
      {},
      { status: "quote_sent", slot: null, techId: null },
      {
        status: "booked",
        slot: { start: "2026-12-24T10:00:00", windowMin: 60 },
        techId: "nl-devon",
        note: "Wants the 50 gallon",
        valueOverride: 2100,
      },
    );
    expect(edited.job).toMatchObject({
      status: "booked",
      slot: { start: "2026-12-24T10:00:00", windowMin: 60 },
      techName: nameOf("nl-devon"),
      note: "Wants the 50 gallon",
      value: 2100,
    });
    expect(edited.call).toMatchObject({ outcome: "booked", stage: "resolved", value: 2100 });
    // The note on the call is what the caller said, not what the office wrote later.
    expect(edited.call.note).toBe("Kitchen sink backing up");
  });

  it("can take a job off a tech and off the calendar", () => {
    const edited = resolvePair({}, {}, { techId: null, slot: null });
    expect(edited.job).toMatchObject({ techId: null, techName: null, slot: null });
  });

  it("touch only the job they were made to", () => {
    const calls = [call("c1", { jobId: "j1" }), call("c2", { jobId: "j2" })];
    const jobs = [job("j1", "c1"), job("j2", "c2")];
    const before = resolve(calls, jobs);
    const after = resolve(calls, jobs, {
      patches: { j2: { status: "lost" }, "SA-2874": { status: "lost" } },
    });
    const find = (activity: typeof before, id: string) =>
      activity.jobs.find((one) => one.id === id);
    expect(find(after, "j1")).toEqual(find(before, "j1"));
    expect(find(after, "j2")?.status).toBe("lost");
    expect(after.jobs).toHaveLength(2);
  });
});

describe("what comes back", () => {
  it("is newest first, with the higher number first in a tie", () => {
    const { calls, jobs } = resolve(
      [
        call("NL-C2039", { at: NOON }),
        call("NL-C2040", { at: EVENING }),
        call("NL-C2041", { at: EVENING }),
      ],
      [
        job("NL-4128", "NL-C2039", { createdAt: NOON }),
        job("NL-4129", "NL-C2040", { createdAt: EVENING }),
        job("NL-4130", "NL-C2041", { createdAt: EVENING }),
      ],
    );
    expect(calls.map(({ id }) => id)).toEqual(["NL-C2041", "NL-C2040", "NL-C2039"]);
    expect(jobs.map(({ id }) => id)).toEqual(["NL-4130", "NL-4129", "NL-4128"]);
  });

  it("has a name for every issue and tech, known or not", () => {
    const known = resolvePair({}, {});
    expect(known.job).toMatchObject({
      issueLabel: "Clogged drain",
      techName: nameOf("nl-priti"),
    });
    expect(known.call.issueLabel).toBe("Clogged drain");
    const strange = resolvePair({ issueId: "gone" }, { issueId: "gone", techId: "nl-gone" });
    expect(strange.job).toMatchObject({ issueLabel: "Service call", techName: null });
    expect(strange.call.issueLabel).toBeNull();
    expect(resolve([call("c1", { issueId: null })]).calls[0]?.issueLabel).toBeNull();
  });

  it("leaves its input alone", () => {
    const input = freeze({
      shop,
      settings,
      calls: [call("c1", { jobId: "j1", at: NOON }), call("c2", { jobId: "j2" })],
      jobs: [job("j1", "c1", { createdAt: NOON }), job("j2", "c2")],
      patches: { j1: { status: "lost" as const } },
    });
    expect(() => resolveActivity(input)).not.toThrow();
    expect(resolveActivity(input)).toEqual(resolveActivity(input));
  });
});
