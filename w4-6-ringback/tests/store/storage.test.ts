// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scenariosFor } from "@/data/scenarios";
import { SHOPS } from "@/data/shops";
import type { SimRecord } from "@/store";
import {
  announceSave,
  finishedRun,
  NORTHLINE,
  openTab,
  setNow,
  STORAGE_KEY,
  store,
  stored,
  SUMMIT,
  THURSDAY,
  type Tab,
  WEDNESDAY,
} from "./tab";

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const simulated = (tab: Tab, shopId = "northline") =>
  tab
    .getActivity(shopId)
    .calls.filter(({ source }) => source === "simulated")
    .map(({ scenarioId }) => scenarioId);

describe("coming back the same day", () => {
  it.each(SHOPS.map((shop) => [shop.shortName, shop] as const))(
    "finds every call played for %s exactly as it was",
    async (_, shop) => {
      for (const day of [WEDNESDAY, "2027-07-14"]) {
        window.localStorage.clear();
        const tab = await openTab(day);
        for (const { id } of scenariosFor(shop, day)) tab.recordRun(finishedRun(tab, shop, id));
        const before = tab.getActivity(shop.id);
        expect(simulated(tab, shop.id)).toHaveLength(10);
        const later = await openTab(day, "16:30:00");
        expect(later.getActivity(shop.id)).toEqual(before);
      }
    },
  );

  it("finds the board, the settings and the shop as they were left", async () => {
    const tab = await openTab();
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    tab.updateJob("NL-4131", { valueOverride: 720, techId: null, slot: null });
    tab.updateJob("NL-4130", { status: "lost", note: "Went with a cousin" });
    tab.updateSettings("northline", (settings) => ({
      ...settings,
      intakeQuestions: settings.intakeQuestions.toReversed(),
      escalation: { ...settings.escalation, ownerName: "Sal" },
    }));
    tab.setActiveShop("summit");

    const later = await openTab();
    expect(later.getActiveShop().id).toBe("summit");
    expect(later.getSettings("northline")).toEqual(tab.getSettings("northline"));
    expect(later.getActivity("northline")).toEqual(tab.getActivity("northline"));
    expect(later.getSettings("summit")).toBe(later.getDefaultSettings("summit"));
  });

  it("saves its state and nothing else", async () => {
    const tab = await openTab();
    tab.setActiveShop("redcedar");
    expect(stored()).toEqual({
      version: 1,
      state: {
        activityDay: WEDNESDAY,
        activeShopId: "redcedar",
        guest: null,
        settings: {},
        jobPatches: {},
        jobFiles: {},
        tickets: [],
        runs: [],
        agency: { sender: "", agency: "" },
        prospects: {},
      },
    });
    expect(window.localStorage).toHaveLength(1);
  });
});

describe("another day", () => {
  async function busyDay(day: string) {
    const tab = await openTab(day);
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    tab.updateJob("NL-4130", { note: "Side gate sticks" });
    tab.updateSettings("northline", { serviceAreas: ["Leaside"] });
    tab.setActiveShop("summit");
    return tab;
  }

  it("opens on a clean board and keeps Settings", async () => {
    await busyDay(WEDNESDAY);
    const next = await openTab(THURSDAY);
    expect(next.demoDay()).toBe(THURSDAY);
    const { calls, jobs } = next.getActivity("northline");
    expect(calls).toHaveLength(128);
    expect(jobs[0]?.id).toBe("NL-4130");
    expect(jobs.some(({ note }) => note === "Side gate sticks")).toBe(false);
    expect(next.getSettings("northline").serviceAreas).toEqual(["Leaside"]);
    expect(next.getActiveShop().id).toBe("summit");

    // What is saved from here on belongs to the new day.
    next.updateJob("NL-4130", { note: "New day" });
    expect(stored().state).toMatchObject({
      activityDay: THURSDAY,
      runs: [],
      jobPatches: { "NL-4130": { note: "New day" } },
    });
  });

  it("carries Friday’s board through the weekend", async () => {
    await busyDay("2026-12-18");
    const saturday = await openTab("2026-12-19");
    expect(simulated(saturday)).toEqual(["burst-pipe"]);
    const monday = await openTab("2026-12-21");
    expect(simulated(monday)).toEqual([]);
  });

  it("does not turn over under a demo that runs past midnight", async () => {
    const tab = await openTab(WEDNESDAY, "23:58:00");
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    const before = tab.getActivity("northline");
    setNow(THURSDAY, "00:02:00");
    expect(tab.demoDay()).toBe(WEDNESDAY);
    expect(tab.getActivity("northline")).toBe(before);
    tab.updateJob("NL-4130", { note: "Side gate sticks" });
    expect(simulated(tab)).toEqual(["burst-pipe"]);
    expect(stored().state.activityDay).toBe(WEDNESDAY);
  });
});

describe("prospecting", () => {
  it("is kept from day to day, whatever shop is on screen", async () => {
    const tab = await openTab(WEDNESDAY);
    tab.updateAgency({ sender: "Robin" });
    tab.updateAgency({ agency: "Steel City Answering" });
    tab.updateProspect("tibbet-plumbing", { stage: "contacted" });
    tab.updateProspect("tibbet-plumbing", { note: "Call back Tuesday" });
    tab.setActiveShop("redcedar");

    const next = await openTab(THURSDAY);
    const { agency, prospects } = stored().state;
    expect(agency).toEqual({ sender: "Robin", agency: "Steel City Answering" });
    expect(prospects).toEqual({
      "tibbet-plumbing": { stage: "contacted", note: "Call back Tuesday" },
    });

    // Taking an edit back leaves nothing behind, and a reset takes back everything.
    next.updateProspect("tibbet-plumbing", { stage: null });
    expect(stored().state.prospects).toEqual({ "tibbet-plumbing": { note: "Call back Tuesday" } });
    next.updateProspect("tibbet-plumbing", { note: null });
    expect(stored().state.prospects).toEqual({});
    next.updateProspect("tibbet-plumbing", { draft: "Hi there" });
    next.resetActivity();
    expect(stored().state.prospects).toEqual({ "tibbet-plumbing": { draft: "Hi there" } });
    next.resetDemo();
    expect(stored().state).toMatchObject({ agency: { sender: "", agency: "" }, prospects: {} });
  });

  it("keeps the good parts of what was damaged", async () => {
    const good = { stage: "demo_booked", draft: "Hi there", note: "Ask for Sal" };
    store({
      agency: { sender: 7, agency: "Steel City Answering" },
      prospects: {
        whole: good,
        "odd-stage": { ...good, stage: "won" },
        "endless-draft": { ...good, draft: "x".repeat(2001) },
        "nothing-left": { stage: "won", extra: true },
        broken: null,
      },
    });
    const tab = await openTab();
    tab.setActiveShop("summit");
    expect(stored().state).toMatchObject({ agency: { sender: "", agency: "" } });
    expect(stored().state.prospects).toEqual({
      whole: good,
      "odd-stage": { draft: "Hi there", note: "Ask for Sal" },
      "endless-draft": { stage: "demo_booked", note: "Ask for Sal" },
    });
  });
});

describe("two windows", () => {
  it("stay in step", async () => {
    const shared = await openTab();
    const own = await openTab();
    shared.recordRun(finishedRun(shared, NORTHLINE, "burst-pipe"));
    shared.updateSettings("northline", { serviceAreas: ["Leaside"] });
    shared.updateJob("NL-4131", { note: "Side gate sticks" });
    expect(simulated(own)).toEqual([]);
    announceSave();
    expect(own.getActivity("northline")).toEqual(shared.getActivity("northline"));
    expect(own.getSettings("northline").serviceAreas).toEqual(["Leaside"]);
  });

  it("do not react to anybody else’s storage", async () => {
    const tab = await openTab();
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    const before = tab.getActivity("northline");
    store({ activityDay: WEDNESDAY, runs: [] });
    announceSave("some-other-app");
    expect(tab.getActivity("northline")).toBe(before);
  });

  it("do not lose tonight’s board to a window opened after midnight", async () => {
    const tonight = await openTab(WEDNESDAY, "23:58:00");
    tonight.recordRun(finishedRun(tonight, NORTHLINE, "burst-pipe"));
    const tomorrow = await openTab(THURSDAY, "00:03:00");
    tomorrow.updateSettings("northline", { serviceAreas: ["Leaside"] });
    announceSave();
    expect(simulated(tonight)).toEqual(["burst-pipe"]);
    expect(tonight.getSettings("northline").serviceAreas).toEqual(["Leaside"]);
  });
});

describe("storage that has been damaged", () => {
  /** Saves two runs, breaks the first, and says which ones a new tab still has. */
  async function survivors(damage: (run: Damaged) => void) {
    window.localStorage.clear();
    const tab = await openTab();
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    tab.recordRun(finishedRun(tab, NORTHLINE, "only-toilet"));
    const { state } = stored();
    const [first] = state.runs as Damaged[];
    if (!first) throw new Error("Nothing was saved.");
    damage(first);
    store(state);
    const later = await openTab();
    return simulated(later).toSorted();
  }
  type Loose = Record<string, unknown>;
  interface Damaged {
    call: Loose & { caller: Loose; thread: Loose[] };
    job: Loose & { slot: Loose };
  }

  it("keeps both runs when nothing is wrong with them", async () => {
    expect(await survivors(() => {})).toEqual(["burst-pipe", "only-toilet"]);
  });

  it.each<[what: string, damage: (run: Damaged) => void]>([
    ["no call", (run) => delete (run as Partial<Damaged>).call],
    ["no job", (run) => delete (run as Partial<Damaged>).job],
    ["a job the call does not know", ({ call }) => (call.jobId = null)],
    ["a call the job does not know", ({ job }) => (job.callId = "NL-C2041")],
    ["a shop that is not there", ({ call }) => (call.shopId = "constructor")],
    ["a date that does not exist", ({ call }) => (call.at = "2026-13-40T99:00:00")],
    ["a time in another format", ({ call }) => (call.at = "2026-12-23T19:42:10Z")],
    ["a caller without a number", ({ call }) => delete call.caller.maskedNumber],
    ["an urgency nobody uses", ({ call }) => (call.urgency = "whenever")],
    ["text where seconds belong", ({ call }) => (call.textBackSec = "8")],
    ["a thread that is not a list", ({ call }) => ((call as Loose).thread = "hello")],
    ["a message from nobody", ({ call }) => (call.thread[1] = { ...call.thread[1], from: "me" })],
    ["a message without a time", ({ call }) => delete call.thread[1]?.at],
    [
      "keywords that are not a list",
      ({ call }) => (call.thread[1] = { ...call.thread[1], keywords: "burst" }),
    ],
    ["a call posing as history", ({ call }) => (call.source = "seed")],
    ["a job posing as history", ({ job }) => (job.source = "seed")],
    ["a status the board has no lane for", ({ job }) => (job.status = "won")],
    ["a tech who does not work here", ({ job }) => (job.techId = "nl-nobody")],
    ["a visit without a window", ({ job }) => delete job.slot.windowMin],
    ["a price below zero", ({ job }) => (job.valueOverride = -5)],
    ["a customer who is not text", ({ job }) => (job.customer = { name: "Priya" })],
  ])("drops a run with %s and keeps the rest", async (_, damage) => {
    expect(await survivors(damage)).toEqual(["only-toilet"]);
  });

  it("keeps only the last of several copies", async () => {
    const tab = await openTab();
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    const { state } = stored();
    const [run] = state.runs as SimRecord[];
    if (!run?.job) throw new Error("Nothing was saved.");
    const newer = { ...run, job: { ...run.job, note: "The newer one" } };
    store({ ...state, runs: [run, run, newer] });
    const later = await openTab();
    expect(simulated(later)).toEqual(["burst-pipe"]);
    expect(later.getActivity("northline").jobs[0]?.note).toBe("The newer one");
  });

  it("keeps the good fields of a board edit", async () => {
    store({
      activityDay: WEDNESDAY,
      jobPatches: {
        "NL-4130": { status: "won", note: "Side gate sticks", valueOverride: "lots" },
        "NL-4129": { techId: "nl-nobody", slot: { start: "soon", windowMin: 60 } },
        "NL-4128": "lost",
        "NL-4127": null,
      },
    });
    const tab = await openTab();
    const { jobs } = tab.getActivity("northline");
    window.localStorage.clear();
    const untouched = (await openTab()).getActivity("northline").jobs;
    expect(jobs[0]).toEqual({ ...untouched[0], note: "Side gate sticks" });
    expect(jobs.slice(1)).toEqual(untouched.slice(1));
  });

  it("repairs settings one field at a time", async () => {
    store({
      activityDay: WEDNESDAY,
      settings: {
        northline: { serviceAreas: ["Leaside"], hours: "always", escalation: { ownerName: "Sal" } },
        summit: null,
        elsewhere: { serviceAreas: [] },
      },
    });
    const tab = await openTab();
    const factory = tab.getDefaultSettings("northline");
    expect(tab.getSettings("northline")).toEqual({
      ...factory,
      serviceAreas: ["Leaside"],
      escalation: { ...factory.escalation, ownerName: "Sal" },
    });
    expect(tab.getSettings("summit")).toEqual(tab.getDefaultSettings("summit"));
  });

  it.each<[what: string, text: string]>([
    ["half a file", '{"state":{"activeShopId":"summit"'],
    ["nothing at all", ""],
    ["null", "null"],
    ["a number", "42"],
    ["a list", "[1,2,3]"],
    ["no state", '{"version":1}'],
    ["a state that is text", '{"state":"summit","version":1}'],
    [
      "a state full of nulls",
      '{"state":{"activityDay":null,"activeShopId":null,"settings":null,"jobPatches":null,"runs":null},"version":1}',
    ],
    [
      "a state full of the wrong things",
      `{"state":{"activityDay":"${WEDNESDAY}","activeShopId":"constructor","settings":[],"jobPatches":[],"runs":{"length":9}},"version":1}`,
    ],
  ])("opens the factory demo on %s", async (_, text) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    window.localStorage.setItem(STORAGE_KEY, text);
    const tab = await openTab();
    expect(tab.getActiveShop().id).toBe("northline");
    expect(tab.getSettings("northline")).toBe(tab.getDefaultSettings("northline"));
    expect(tab.getActivity("northline").calls).toHaveLength(128);
    // And it can save again.
    tab.setActiveShop("summit");
    expect(stored().state.activeShopId).toBe("summit");
  });

  it("does not let a stored key reach every object", async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      `{"state":{"activityDay":"${WEDNESDAY}","__proto__":{"polluted":true},"jobPatches":{"__proto__":{"note":"polluted"}},"settings":{"__proto__":{"serviceAreas":[]}}},"version":1}`,
    );
    const tab = await openTab();
    expect(({} as Loose).polluted).toBeUndefined();
    expect(tab.getActivity("northline").jobs.some(({ note }) => note === "polluted")).toBe(false);
    expect(tab.getSettings("northline").serviceAreas.length).toBeGreaterThan(5);
  });
});

describe("a browser that will not store anything", () => {
  async function useTheApp(tab: Tab) {
    tab.setActiveShop("summit");
    tab.recordRun(finishedRun(tab, SUMMIT, "furnace-puddle"));
    tab.updateSettings("summit", { serviceAreas: ["Bowness"] });
    expect(tab.getActiveShop().id).toBe("summit");
    expect(simulated(tab, "summit")).toEqual(["furnace-puddle"]);
    expect(tab.getSettings("summit").serviceAreas).toEqual(["Bowness"]);
    tab.resetDemo();
    expect(simulated(tab, "summit")).toEqual([]);
  }

  it("still runs the whole demo when storage is full", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    await useTheApp(await openTab());
  });

  it("still runs the whole demo when storage is forbidden", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
    await useTheApp(await openTab());
  });
});
