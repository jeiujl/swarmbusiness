// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarize } from "@/lib/metrics";
import type { JobPatch, ResolvedJob } from "@/lib/types";
import {
  finishedRun,
  NORTHLINE,
  openTab,
  REDCEDAR,
  STORAGE_KEY,
  SUMMIT,
  type Tab,
  WEDNESDAY,
} from "./tab";

let tab: Tab;
beforeEach(async () => {
  window.localStorage.clear();
  tab = await openTab();
});
afterEach(() => {
  vi.useRealTimers();
});

const jobNumbered = (id: string): ResolvedJob => {
  const job = tab.getActivity("northline").jobs.find((one) => one.id === id);
  if (!job) throw new Error(`There is no job ${id}.`);
  return job;
};

describe("the first visit", () => {
  it("opens on Northline's month", () => {
    expect(tab.demoDay()).toBe(WEDNESDAY);
    expect(tab.getActiveShop().id).toBe("northline");
    expect(tab.getSettings("northline")).toBe(tab.getDefaultSettings("northline"));
    const { calls, jobs } = tab.getActivity("northline");
    expect(calls).toHaveLength(128);
    expect(summarize(calls)).toMatchObject({ booked: 31, revenue: 17_175 });
    expect(jobs[0]?.id).toBe("NL-4130");
  });

  it("falls back to the first shop for one it does not know", () => {
    expect(tab.getShop("constructor").id).toBe("northline");
    expect(tab.getShops()).toEqual([NORTHLINE, SUMMIT, REDCEDAR]);
  });
});

describe("a finished run", () => {
  it("adds one call and one job, and moves the month with them", () => {
    const before = tab.getActivity("northline");
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    const after = tab.getActivity("northline");
    expect(after.calls.length).toBe(before.calls.length + 1);
    expect(after.jobs.length).toBe(before.jobs.length + 1);
    expect(after.calls[0]).toMatchObject({ outcome: "booked", value: 650, source: "simulated" });
    expect(after.calls[0]?.job).toBe(after.jobs.find(({ id }) => id === "NL-4131"));
    expect(summarize(after.calls)).toMatchObject({ booked: 32, revenue: 17_825 });
  });

  it("stays with its own shop", () => {
    const summit = tab.getActivity("summit");
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    expect(tab.getActivity("summit").calls).toEqual(summit.calls);
  });

  it("adds a call and no job when there was nothing to book", () => {
    const before = tab.getActivity("northline");
    tab.recordRun(finishedRun(tab, NORTHLINE, "wrong-number"));
    const after = tab.getActivity("northline");
    expect(after.calls.length).toBe(before.calls.length + 1);
    expect(after.jobs).toHaveLength(before.jobs.length);
  });

  it("replaces its earlier result when it is played again", () => {
    for (let round = 0; round < 10; round += 1) {
      tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
      tab.recordRun(finishedRun(tab, NORTHLINE, "wrong-number"));
    }
    const { calls, jobs } = tab.getActivity("northline");
    const simulated = calls.filter(({ source }) => source === "simulated");
    expect(simulated.map(({ scenarioId }) => scenarioId).toSorted()).toEqual([
      "burst-pipe",
      "wrong-number",
    ]);
    expect(jobs.filter(({ source }) => source === "simulated").map(({ id }) => id)).toEqual([
      "NL-4131",
    ]);
  });

  it("can be taken off the board again, along with its edits", () => {
    const before = tab.getActivity("northline");
    const run = finishedRun(tab, NORTHLINE, "burst-pipe");
    tab.recordRun(run);
    tab.recordRun(finishedRun(tab, NORTHLINE, "wrong-number"));
    tab.updateJob("NL-4131", { status: "lost" });
    tab.updateJob("NL-4130", { note: "Side gate sticks" });

    tab.discardRun(run.call.id);
    const after = tab.getActivity("northline");
    expect(after.jobs.map(({ id }) => id)).toEqual(before.jobs.map(({ id }) => id));
    expect(after.calls.filter(({ source }) => source === "simulated")).toHaveLength(1);
    expect(jobNumbered("NL-4130").note).toBe("Side gate sticks");

    tab.recordRun(run);
    expect(jobNumbered("NL-4131").status).toBe("booked");
  });

  it("changes nothing when a call that never ran is taken off", () => {
    const before = tab.getActivity("northline");
    tab.discardRun("NL-SIM-burst-pipe");
    expect(tab.getActivity("northline")).toBe(before);
  });

  it("starts without the edits made to its earlier result", () => {
    const run = finishedRun(tab, NORTHLINE, "burst-pipe");
    tab.recordRun(run);
    tab.updateJob("NL-4131", { status: "lost", note: "Went with a cousin" });
    tab.updateJob("NL-4130", { note: "Side gate sticks" });
    expect(jobNumbered("NL-4131").status).toBe("lost");

    tab.recordRun(run);
    expect(jobNumbered("NL-4131")).toMatchObject({ status: "booked", note: run.job?.note });
    expect(jobNumbered("NL-4130").note).toBe("Side gate sticks");
  });

  it("keeps the newer of two runs that filed the same job number", () => {
    // Two windows can each hand out the next free number before they hear from one another.
    const first = finishedRun(tab, NORTHLINE, "burst-pipe");
    const second = finishedRun(tab, NORTHLINE, "only-toilet");
    expect(second.job?.id).toBe(first.job?.id);
    tab.recordRun(first);
    tab.recordRun(second);
    const { calls, jobs } = tab.getActivity("northline");
    expect(jobs.filter(({ id }) => id === second.job?.id)).toHaveLength(1);
    expect(jobNumbered("NL-4131").callId).toBe(second.call.id);
    expect(calls.some(({ id }) => id === first.call.id)).toBe(false);
  });
});

describe("board edits", () => {
  it("move the board, the log and the money together", () => {
    const before = summarize(tab.getActivity("northline").calls);
    const booked = tab
      .getActivity("northline")
      .jobs.find(({ status, rescheduled }) => status === "booked" && !rescheduled);
    if (!booked) throw new Error("Nothing is booked.");
    tab.updateJob(booked.id, { status: "lost" });
    const { calls } = tab.getActivity("northline");
    expect(calls.find(({ id }) => id === booked.callId)?.outcome).toBe("lost");
    expect(summarize(calls)).toMatchObject({
      booked: before.booked - 1,
      lost: before.lost + 1,
      revenue: before.revenue - booked.value,
    });
  });

  it("add up, one field at a time", () => {
    tab.updateJob("NL-4130", { status: "booked", techId: "nl-owen" });
    tab.updateJob("NL-4130", { valueOverride: 510 });
    tab.updateJob("NL-4130", { note: "" });
    expect(jobNumbered("NL-4130")).toMatchObject({
      status: "booked",
      techId: "nl-owen",
      value: 510,
      note: "",
    });
    // Null is a real choice: nobody is going, and the price follows Settings again.
    tab.updateJob("NL-4130", { techId: null, valueOverride: null });
    expect(jobNumbered("NL-4130")).toMatchObject({ techId: null, techName: null });
    expect(jobNumbered("NL-4130").value).not.toBe(510);
  });

  it("leave a field alone when it comes in undefined", () => {
    const before = jobNumbered("NL-4129");
    const patch: JobPatch = { status: undefined, techId: undefined, note: "Call from the truck" };
    tab.updateJob("NL-4129", patch);
    expect(jobNumbered("NL-4129")).toEqual({ ...before, note: "Call from the truck" });
  });
});

describe("settings", () => {
  it("move every screen at once", () => {
    const { jobValues } = tab.getSettings("northline");
    tab.updateSettings("northline", { jobValues: { ...jobValues, burst_pipe: 750 } });
    // Four burst pipes were booked this month.
    expect(summarize(tab.getActivity("northline").calls).revenue).toBe(17_175 + 4 * 100);
  });

  it("take a change or a function of what is there", () => {
    tab.updateSettings("northline", { serviceAreas: ["Leaside"] });
    tab.updateSettings("northline", (current) => ({
      ...current,
      serviceAreas: [...current.serviceAreas, "Pickering"],
    }));
    expect(tab.getSettings("northline").serviceAreas).toEqual(["Leaside", "Pickering"]);
    tab.updateSettings("northline", { serviceAreas: undefined });
    expect(tab.getSettings("northline").serviceAreas).toEqual(["Leaside", "Pickering"]);
  });

  it("belong to one shop, and never reach the factory", () => {
    const factory = structuredClone(tab.getDefaultSettings("northline"));
    tab.updateSettings("northline", { emergencyKeywords: [] });
    expect(tab.getSettings("summit")).toBe(tab.getDefaultSettings("summit"));
    expect(tab.getDefaultSettings("northline")).toEqual(factory);
    tab.updateSettings("summit", { serviceAreas: [] });
    tab.resetSettings("northline");
    expect(tab.getSettings("northline")).toBe(tab.getDefaultSettings("northline"));
    expect(tab.getSettings("summit").serviceAreas).toEqual([]);
  });
});

describe("starting over", () => {
  function makeAMess() {
    tab.setActiveShop("summit");
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    tab.updateJob("NL-4130", { note: "Side gate sticks" });
    tab.updateSettings("northline", { serviceAreas: ["Leaside"] });
  }

  it("clears calls and edits, and leaves Settings", () => {
    const { jobs } = tab.getActivity("northline");
    makeAMess();
    tab.resetActivity();
    expect(tab.getActivity("northline").jobs).toEqual(jobs);
    expect(tab.getSettings("northline").serviceAreas).toEqual(["Leaside"]);
    expect(tab.getActiveShop().id).toBe("summit");
  });

  it("goes back to the factory demo without leaving the shop on screen", () => {
    const fresh = tab.getActivity("northline");
    makeAMess();
    tab.resetDemo();
    expect(tab.getActivity("northline")).toEqual(fresh);
    expect(tab.getSettings("northline")).toBe(tab.getDefaultSettings("northline"));
    expect(tab.getActiveShop().id).toBe("summit");
  });
});

describe("a shop that is not there", () => {
  it("cannot be opened or edited", () => {
    tab.setActiveShop("constructor");
    tab.updateSettings("somewhere-else", { serviceAreas: [] });
    expect(tab.getActiveShop().id).toBe("northline");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("reads as the first one, whatever the id", () => {
    for (const id of ["somewhere-else", "constructor", "__proto__"]) {
      expect(tab.getSettings(id)).toEqual(tab.getDefaultSettings("northline"));
      expect(tab.getActivity(id).calls).toHaveLength(128);
    }
  });
});
