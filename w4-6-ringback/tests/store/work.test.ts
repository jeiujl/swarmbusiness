// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JOB_FILE_LIMITS } from "@/lib/job-file";
import { summarize } from "@/lib/metrics";
import type { GuestProfile, JobFile, Quote, ResolvedJob } from "@/lib/types";
import {
  announceSave,
  finishedRun,
  NORTHLINE,
  openTab,
  store,
  stored,
  type Tab,
  THURSDAY,
  WEDNESDAY,
} from "./tab";

const NOW = `${WEDNESDAY}T19:42:00`;
const QUOTE: Quote = {
  lines: [
    { label: "40 gallon gas tank, installed", amount: 1850 },
    { label: "Haul away the old one", amount: 90 },
    { label: "Neighbour discount", amount: -40 },
  ],
  validUntil: "2027-01-22",
  note: "Price holds if the vent can stay where it is.",
  sentAt: NOW,
};

let tab: Tab;
beforeEach(async () => {
  window.localStorage.clear();
  tab = await openTab();
});
afterEach(() => {
  vi.useRealTimers();
});

const jobNumbered = (id: string, from: Tab = tab): ResolvedJob => {
  const job = from.getActivity("northline").jobs.find((one) => one.id === id);
  if (!job) throw new Error(`There is no job ${id}.`);
  return job;
};

/** Everything about the demo, the way it is saved. */
const everything = () => structuredClone(stored().state);

describe("working on a job", () => {
  it("changes the ticket and the file in one go", () => {
    tab.workOnJob("NL-4125", {
      patch: { status: "quote_sent", valueOverride: 1900 },
      quote: QUOTE,
      log: [{ kind: "quote", text: "Quoted $1,900." }],
    });
    expect(jobNumbered("NL-4125")).toMatchObject({ status: "quote_sent", value: 1900 });
    expect(tab.getJobFile("NL-4125")).toEqual({
      log: [{ at: NOW, kind: "quote", text: "Quoted $1,900." }],
      quote: QUOTE,
      lostReason: null,
      callAt: null,
    });
  });

  it("adds to the log, oldest first, with the clock on the wall", () => {
    tab.workOnJob("NL-4130", { log: [{ kind: "call", text: "Called Siobhan, no answer." }] });
    tab.setClock(`${WEDNESDAY}T19:55:30`);
    tab.workOnJob("NL-4130", {
      log: [{ kind: "note", text: "Rings out after six." }],
      callAt: `${THURSDAY}T09:00:00`,
    });
    const { log, callAt } = tab.getJobFile("NL-4130");
    expect(log.map(({ at }) => at)).toEqual([NOW, `${WEDNESDAY}T19:55:30`]);
    expect(callAt).toBe(`${THURSDAY}T09:00:00`);
  });

  it("keeps the log to a size a browser can hold", () => {
    for (let line = 0; line < JOB_FILE_LIMITS.entries + 5; line += 1) {
      tab.workOnJob("NL-4130", { log: [{ kind: "note", text: `${line} ${"x".repeat(700)}` }] });
    }
    const { log } = tab.getJobFile("NL-4130");
    expect(log).toHaveLength(JOB_FILE_LIMITS.entries);
    expect(log[0]?.text.startsWith("5 ")).toBe(true);
    expect(log.every(({ text }) => text.length === JOB_FILE_LIMITS.entry)).toBe(true);
  });

  it("does not move a figure by writing in a file", () => {
    const before = tab.getActivity("northline");
    tab.workOnJob("NL-4130", { log: [{ kind: "call", text: "Called Siobhan." }] });
    expect(tab.getActivity("northline")).toBe(before);
  });
});

describe("undo", () => {
  it("leaves no trace of a step", () => {
    tab.updateJob("NL-4129", { note: "Side gate sticks" });
    const before = everything();
    const undo = tab.workOnJob("NL-4129", {
      patch: { status: "lost", slot: null, techId: null },
      lostReason: "went_elsewhere",
      log: [{ kind: "status", text: "Lost. Went with another shop." }],
    });
    expect(jobNumbered("NL-4129").status).toBe("lost");
    undo();
    expect(everything()).toEqual(before);
    expect(jobNumbered("NL-4129").note).toBe("Side gate sticks");
  });

  it("takes back one step and keeps the ones after it", () => {
    const undoCall = tab.workOnJob("NL-4130", {
      log: [{ kind: "call", text: "Called Siobhan, no answer." }],
      callAt: `${THURSDAY}T09:00:00`,
    });
    tab.workOnJob("NL-4130", {
      patch: { note: "Ask for the layout" },
      log: [{ kind: "note", text: "Note changed." }],
    });
    undoCall();
    expect(tab.getJobFile("NL-4130")).toMatchObject({
      log: [{ kind: "note", text: "Note changed." }],
      callAt: null,
    });
    expect(jobNumbered("NL-4130").note).toBe("Ask for the layout");
  });

  it("still knows what to do after another window has saved", async () => {
    const before = everything_();
    const undo = tab.workOnJob("NL-4130", {
      patch: { status: "lost" },
      lostReason: "never_reached",
      log: [{ kind: "status", text: "Lost. Never got hold of them." }],
    });
    const other = await openTab();
    other.updateJob("NL-4128", { note: "Unit 1207, buzz twice" });
    announceSave();
    expect(jobNumbered("NL-4128").note).toBe("Unit 1207, buzz twice");
    undo();
    expect(jobNumbered("NL-4130").status).toBe("needs_callback");
    expect(jobNumbered("NL-4128").note).toBe("Unit 1207, buzz twice");
    expect(before.jobFiles).toEqual({});
    expect(stored().state.jobFiles).toEqual({});
  });

  it("covers any change to the demo", () => {
    tab.updateSettings("northline", { serviceAreas: ["Leaside"] });
    const before = everything();
    const undo = tab.undoable(() => {
      tab.updateSettings("northline", { serviceAreas: [], emergencyKeywords: ["burst"] });
      tab.updateSettings("summit", { serviceAreas: ["Bowness"] });
      tab.updateProspect("tibbet-plumbing", { stage: "contacted" });
    });
    undo();
    expect(everything()).toEqual(before);
    expect(tab.getSettings("summit")).toBe(tab.getDefaultSettings("summit"));
  });

  /** `everything`, for a demo in which nothing has been saved yet. */
  function everything_() {
    tab.setActiveShop("northline");
    return everything();
  }
});

describe("ringing somebody who has no ticket", () => {
  const LANDLINE = "NL-C1924";
  const QUIET = "NL-C2040";

  it("puts one on today’s board and says so in the log", () => {
    const before = summarize(tab.getActivity("northline").calls);
    const id = tab.openTicket("northline", LANDLINE);
    expect(id).toBe("NL-5001");
    expect(tab.openTicket("northline", LANDLINE)).toBe(id);
    expect(tab.openTicket("northline", QUIET)).toBe("NL-5002");
    const { calls, jobs } = tab.getActivity("northline");
    expect(jobs[0]).toMatchObject({ id: "NL-5002", createdAt: NOW, status: "needs_callback" });
    expect(calls.find((call) => call.id === LANDLINE)).toMatchObject({
      outcome: "needs_callback",
      job: { id: "NL-5001" },
    });
    expect(summarize(calls)).toEqual({ ...before, noReply: before.noReply - 2, byPhone: 2 });
  });

  it("has a ticket already, or is nobody to ring", () => {
    const { calls } = tab.getActivity("northline");
    const booked = calls.find((call) => call.outcome === "booked");
    const wrong = calls.find((call) => call.outcome === "wrong_number");
    const stop = calls.find((call) => call.outcome === "opted_out");
    const answered = calls.find((call) => call.outcome === "answered");
    expect(tab.openTicket("northline", booked?.id ?? "")).toBe(booked?.job?.id);
    for (const call of [wrong, stop, answered]) {
      expect(call).toBeDefined();
      expect(tab.openTicket("northline", call?.id ?? "")).toBeNull();
    }
    expect(tab.openTicket("northline", "constructor")).toBeNull();
    expect(tab.openTicket("summit", QUIET)).toBeNull();
  });

  it("goes back to a call that was never answered, with everything that hung on it", () => {
    const before = tab.getActivity("northline");
    const undo = tab.undoable(() => {
      const id = tab.openTicket("northline", QUIET) ?? "";
      tab.workOnJob(id, {
        patch: { customer: "Marek", issueId: "sump_pump" },
        log: [{ kind: "call", text: "Called Marek." }],
      });
    });
    expect(tab.getActivity("northline").calls[1]?.caller.firstName).toBe("Marek");
    undo();
    expect(tab.getActivity("northline")).toEqual(before);
    expect(stored().state).toMatchObject({ tickets: [], jobPatches: {}, jobFiles: {} });
  });

  it("does not take the number of the call that is being played", () => {
    const playing = finishedRun(tab, NORTHLINE, "burst-pipe");
    tab.openTicket("northline", QUIET);
    tab.recordRun(playing);
    expect(jobNumbered("NL-4131").callId).toBe(playing.call.id);
    expect(jobNumbered("NL-5001").callId).toBe(QUIET);
    expect(finishedRun(tab, NORTHLINE, "only-toilet").job?.id).toBe("NL-4132");
  });

  it("goes with its call when that call is played again", () => {
    const quiet = finishedRun(tab, NORTHLINE, "went-quiet");
    tab.recordRun(quiet);
    const id = tab.openTicket("northline", quiet.call.id) ?? "";
    tab.workOnJob(id, { log: [{ kind: "call", text: "Called, no answer." }] });
    tab.recordRun(finishedRun(tab, NORTHLINE, "went-quiet"));
    expect(tab.getActivity("northline").jobs.some((job) => job.id === id)).toBe(false);
    expect(stored().state).toMatchObject({ tickets: [], jobFiles: {} });

    const again = tab.openTicket("northline", quiet.call.id) ?? "";
    tab.workOnJob(again, { patch: { note: "Rang once" } });
    tab.discardRun(quiet.call.id);
    expect(stored().state).toMatchObject({ tickets: [], jobPatches: {}, runs: [] });
  });
});

describe("what lasts", () => {
  function busyEvening(from: Tab) {
    const id = from.openTicket("northline", "NL-C2040") ?? "";
    from.workOnJob(id, { patch: { customer: "Marek" }, callAt: `${THURSDAY}T09:00:00` });
    from.workOnJob("NL-4125", {
      quote: QUOTE,
      patch: { valueOverride: 1900 },
      log: [{ kind: "quote", text: "Quoted $1,900." }],
    });
    from.workOnJob("NL-4124", { lostReason: "went_elsewhere" });
  }

  it("is there after a reload, and gone the next morning", async () => {
    busyEvening(tab);
    const later = await openTab();
    expect(later.getActivity("northline")).toEqual(tab.getActivity("northline"));
    for (const id of ["NL-5001", "NL-4125", "NL-4124"]) {
      expect(later.getJobFile(id)).toEqual(tab.getJobFile(id));
    }
    const tomorrow = await openTab(THURSDAY);
    expect(tomorrow.getJobFile("NL-4125").log).toEqual([]);
    expect(tomorrow.getActivity("northline").jobs[0]?.id).toBe("NL-4130");
  });

  it("goes when the demo is reset, and when only the board is", () => {
    const fresh = tab.getActivity("northline");
    for (const reset of [tab.resetActivity, tab.resetDemo]) {
      busyEvening(tab);
      reset();
      expect(tab.getActivity("northline")).toEqual(fresh);
      expect(stored().state).toMatchObject({ jobPatches: {}, jobFiles: {}, tickets: [] });
    }
  });

  it("goes with a run that is played again", () => {
    const run = finishedRun(tab, NORTHLINE, "burst-pipe");
    tab.recordRun(run);
    tab.workOnJob("NL-4131", { log: [{ kind: "moved", text: "Moved to 9:00 PM." }] });
    tab.workOnJob("NL-4130", { log: [{ kind: "call", text: "Called Siobhan." }] });
    tab.recordRun(run);
    expect(tab.getJobFile("NL-4131").log).toEqual([]);
    expect(tab.getJobFile("NL-4130").log).toHaveLength(1);
  });

  it("keeps the good parts of what was damaged", async () => {
    busyEvening(tab);
    const { state } = stored();
    const [ticket] = state.tickets as Record<string, unknown>[];
    const good: Partial<JobFile> = {
      log: [{ at: NOW, kind: "note", text: "Fine" }],
      quote: QUOTE,
      lostReason: "too_far",
      callAt: NOW,
    };
    const line = { label: "Tank", amount: 1850 };
    const cases: Record<string, [damaged: object, kept: Partial<JobFile>]> = {
      whole: [good, good],
      "no-kind": [
        { ...good, log: [{ at: NOW, text: "Fine" }] },
        { ...good, log: [] },
      ],
      "no-date": [
        { ...good, callAt: "soon" },
        { ...good, callAt: null },
      ],
      "odd-reason": [
        { ...good, lostReason: "aliens" },
        { ...good, lostReason: null },
      ],
      "endless-line": [
        { ...good, log: [{ at: NOW, kind: "note", text: "x".repeat(601) }] },
        { ...good, log: [] },
      ],
      "no-day": [
        { ...good, quote: { ...QUOTE, validUntil: "2026-02-30" } },
        { ...good, quote: null },
      ],
      "text-for-money": [
        { ...good, quote: { ...QUOTE, lines: [{ ...line, amount: "1850" }] } },
        { ...good, quote: null },
      ],
      "too-much-money": [
        { ...good, quote: { ...QUOTE, lines: [{ ...line, amount: 1e9 }] } },
        { ...good, quote: null },
      ],
    };
    store({
      ...state,
      jobFiles: {
        ...Object.fromEntries(Object.entries(cases).map(([id, [damaged]]) => [id, damaged])),
        broken: null,
        text: "hello",
      },
      tickets: [
        ticket,
        { ...ticket, id: "NL-5002", callId: "NL-C2028", status: "won" },
        { ...ticket, id: "NL-5003", callId: "NL-C2025", source: "seed" },
        { ...ticket, id: "NL-5004", callId: "NL-C2015", shopId: "guest" },
        null,
      ],
    });
    const later = await openTab();
    for (const [id, [, kept]] of Object.entries(cases)) {
      expect([id, later.getJobFile(id)]).toEqual([id, { ...good, ...kept }]);
    }
    expect(later.getJobFile("broken").log).toEqual([]);
    const { jobs } = later.getActivity("northline");
    expect(jobs.filter(({ source }) => source === "by_hand").map(({ id }) => id)).toEqual([
      "NL-5001",
    ]);
  });

  it("keeps one ticket for a call, and one for a number", async () => {
    tab.openTicket("northline", "NL-C2040");
    const { state } = stored();
    const [ticket] = state.tickets as Record<string, unknown>[];
    store({
      ...state,
      tickets: [
        ticket,
        { ...ticket, id: "NL-5002" },
        { ...ticket, callId: "NL-C2028", id: "NL-5002" },
      ],
    });
    const later = await openTab();
    expect(
      later
        .getActivity("northline")
        .jobs.filter(({ source }) => source === "by_hand")
        .map(({ id, callId }) => [id, callId]),
    ).toEqual([
      ["NL-5002", "NL-C2028"],
      ["NL-5001", "NL-C2040"],
    ]);
  });
});

describe("a prospect’s own shop", () => {
  const BRAZOS: GuestProfile = {
    name: "Brazos Bend Plumbing",
    trade: "plumbing",
    city: "Austin",
    region: "TX",
    areaCode: "512",
    ownerName: "Rosa",
    areas: ["Hyde Park", "Zilker"],
    outside: "Bastrop",
  };

  function workThere() {
    const guest = tab.getActiveShop();
    tab.recordRun(finishedRun(tab, guest, "burst-pipe"));
    const quiet = tab.getActivity("guest").calls.find((call) => call.outcome === "no_reply");
    const id = tab.openTicket("guest", quiet?.id ?? "") ?? "";
    tab.workOnJob(id, { log: [{ kind: "call", text: "Called, no answer." }] });
    tab.workOnJob("BB-4130", { patch: { note: "Side gate sticks" }, lostReason: "too_far" });
    tab.updateSettings("guest", { serviceAreas: ["Zilker"] });
    return id;
  }

  it("takes its files and its tickets along when it goes", () => {
    tab.setGuest(BRAZOS);
    expect(workThere()).toBe("BB-5001");
    tab.workOnJob("NL-4130", { log: [{ kind: "call", text: "Called Siobhan." }] });
    tab.setGuest(null);
    expect(stored().state).toMatchObject({ tickets: [], runs: [], jobPatches: {} });
    expect(Object.keys(stored().state.jobFiles as object)).toEqual(["NL-4130"]);
  });

  it("comes back with everything that was done to it", () => {
    tab.setGuest(BRAZOS);
    workThere();
    const before = everything();
    const activity = tab.getActivity("guest");
    const undo = tab.setGuest(null);
    expect(tab.getShops()).toHaveLength(3);
    undo();
    expect(everything()).toEqual(before);
    expect(tab.getActiveShop().name).toBe("Brazos Bend Plumbing");
    expect(tab.getActivity("guest")).toEqual(activity);
  });

  it("makes way again when it was put on by mistake", () => {
    tab.setActiveShop("summit");
    const undo = tab.setGuest(BRAZOS);
    expect(tab.getActiveShop().id).toBe("guest");
    undo();
    expect(tab.getShops()).toHaveLength(3);
    expect(tab.getActiveShop().id).toBe("summit");
  });

  it("stays away once somebody else has taken its place", () => {
    tab.setGuest(BRAZOS);
    workThere();
    const undo = tab.setGuest(null);
    tab.setGuest({ ...BRAZOS, name: "Bee Branch Plumbing" });
    undo();
    expect(tab.getActiveShop().name).toBe("Bee Branch Plumbing");
    expect(tab.getActivity("guest").calls).toHaveLength(128);
    expect(tab.getActivity("guest").jobs[0]?.note).not.toBe("Side gate sticks");
  });
});
