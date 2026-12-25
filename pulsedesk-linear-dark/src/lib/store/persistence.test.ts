/** Runs the store as a browser does: tabs that open, reload and close, and one disk. */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { VerticalId } from "@/lib/types";

const { toast } = vi.hoisted(() => ({ toast: vi.fn() }));
vi.mock("@/components/ui/toast", () => ({ toast }));

process.env.TZ = "America/Chicago";

const KEY = "pulsedesk";
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const NOW = new Date(2027, 4, 11, 9, 30).getTime();

/** localStorage, which can also be full or forbidden. */
class Disk {
  items = new Map<string, string>();
  writes = 0;
  problem: "none" | "full" | "forbidden" = "none";
  getItem(key: string) {
    if (this.problem === "forbidden") throw new DOMException("denied", "SecurityError");
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.problem !== "none") throw new DOMException("no room", "QuotaExceededError");
    this.items.set(key, value);
    this.writes++;
  }
  get saved() {
    return JSON.parse(this.items.get(KEY) ?? "null")?.state;
  }
}

let disk: Disk;
/** Lets what was put off to the end of the task happen. */
const settle = () => Promise.resolve();

async function openTab() {
  const page = new EventTarget();
  const tab = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", tab);
  vi.resetModules();
  const { usePulse } = await import("./pulse");
  const { useUi } = await import("./ui");
  const show = (visibilityState: "visible" | "hidden") => {
    tab.visibilityState = visibilityState;
    vi.stubGlobal("document", tab);
    tab.dispatchEvent(new Event("visibilitychange"));
  };
  return {
    pulse: usePulse.getState,
    leads: (id: VerticalId = "roofing") => usePulse.getState().workspaces[id].leads,
    useUi,
    leave: () => page.dispatchEvent(new Event("pagehide")),
    focus: () => page.dispatchEvent(new Event("focus")),
    show,
    /** Another tab wrote to the disk, or somebody cleared it. */
    hear: (key: string | null = KEY) =>
      page.dispatchEvent(Object.assign(new Event("storage"), { key })),
  };
}

const newestAge = (tab: Awaited<ReturnType<typeof openTab>>) =>
  Date.now() - Math.max(...Object.values(tab.leads()).map((lead) => lead.createdAt));

beforeEach(() => {
  toast.mockClear();
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"], now: NOW });
  disk = new Disk();
  vi.stubGlobal("localStorage", disk);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a reload", () => {
  it("brings back what was done, on fresh sample data", async () => {
    const before = await openTab();
    const [leadId] = before.pulse().workspaces.roofing.board.qualified;
    before.pulse().moveLead(leadId, "lost");
    before.pulse().setProspect({ callerName: "Sam" });
    await settle();

    vi.setSystemTime(NOW + 3 * DAY);
    const after = await openTab();
    expect(after.leads()[leadId].stage).toBe("lost");
    expect(after.pulse().prospect.callerName).toBe("Sam");
    expect(newestAge(after)).toBeLessThan(10 * MINUTE);
  });

  it("keeps only the industries somebody changed", async () => {
    const tab = await openTab();
    expect(disk.writes).toBe(0);
    tab.pulse().setVertical("medspa");
    await settle();
    expect(disk.saved).toMatchObject({ verticalId: "medspa", workspaces: {} });
    tab.pulse().setRoi({ avgTicket: 700 });
    await vi.runAllTimersAsync();
    expect(Object.keys(disk.saved.workspaces)).toEqual(["medspa"]);
    expect(disk.items.get(KEY)!.length).toBeLessThan(1000);

    tab.pulse().resetVertical();
    await vi.runAllTimersAsync();
    expect(disk.saved.workspaces).toEqual({});
  });

  it("starts clean when the save is damaged, and does not complain", async () => {
    disk.items.set(KEY, '{"state":{"verticalId":"medspa","workspaces":{"medspa":{"leads":7}}');
    const tab = await openTab();
    expect(tab.pulse().verticalId).toBe("roofing");
    expect(Object.keys(tab.leads()).length).toBeGreaterThan(15);
    expect(toast).not.toHaveBeenCalled();
  });
});

describe("writing", () => {
  it("saves one change before anything else can happen", async () => {
    const tab = await openTab();
    const [leadId] = Object.keys(tab.leads());
    tab.pulse().setAiPaused(leadId, true);
    await settle();
    expect(disk.saved.workspaces.roofing.leads[leadId].aiPaused).toBe(true);
  });

  it("writes a drag once it is over", async () => {
    const tab = await openTab();
    for (let missedPct = 20; missedPct < 60; missedPct++) {
      tab.pulse().setRoi({ missedPct });
      await vi.advanceTimersByTimeAsync(16);
    }
    expect(disk.writes).toBe(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(disk.writes).toBe(2);
    expect(disk.saved.workspaces.roofing.roi.missedPct).toBe(59);
  });

  it("does not lose the end of a drag when the page closes", async () => {
    for (const close of ["leave", "hide"] as const) {
      const tab = await openTab();
      tab.pulse().setRoi({ missedPct: 30 });
      await settle();
      tab.pulse().setRoi({ missedPct: 31 });
      if (close === "leave") tab.leave();
      else tab.show("hidden");
      expect(disk.saved.workspaces.roofing.roi.missedPct).toBe(31);
      const { writes } = disk;
      await vi.runAllTimersAsync();
      expect(disk.writes).toBe(writes);
      disk.items.clear();
    }
  });
});

describe("a browser that cannot save", () => {
  it("runs in memory and says so once when storage is forbidden", async () => {
    disk.problem = "forbidden";
    const tab = await openTab();
    const [leadId] = tab.pulse().workspaces.roofing.board.new;
    tab.pulse().moveLead(leadId, "won");
    await vi.runAllTimersAsync();
    tab.pulse().addNote(leadId, "Still works.");
    await vi.runAllTimersAsync();
    expect(tab.leads()[leadId].stage).toBe("won");
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast.mock.calls[0][0].title).toBe("This browser is not saving changes");
  });

  it("does the same when there is no storage at all", async () => {
    vi.stubGlobal("localStorage", undefined);
    const tab = await openTab();
    tab.pulse().setVertical("cleaning");
    await vi.runAllTimersAsync();
    expect(tab.pulse().verticalId).toBe("cleaning");
    expect(toast).toHaveBeenCalledTimes(1);
  });

  it("saves everything as soon as there is room again", async () => {
    disk.problem = "full";
    const tab = await openTab();
    const [first, second] = Object.keys(tab.leads());
    tab.pulse().setAiPaused(first, true);
    await vi.runAllTimersAsync();
    expect(toast).toHaveBeenCalledTimes(1);
    disk.problem = "none";
    tab.pulse().setAiPaused(second, true);
    await vi.runAllTimersAsync();
    const { leads } = disk.saved.workspaces.roofing;
    expect([leads[first].aiPaused, leads[second].aiPaused]).toEqual([true, true]);
    expect(toast).toHaveBeenCalledTimes(1);
  });
});

describe("two tabs", () => {
  it("do not write over each other", async () => {
    const one = await openTab();
    const two = await openTab();
    one.pulse().setVertical("medspa");
    one.pulse().setRoi({ avgTicket: 700 });
    await vi.runAllTimersAsync();
    /* The second tab has not heard yet. */
    const [leadId] = two.pulse().workspaces.roofing.board.new;
    two.pulse().moveLead(leadId, "won");
    await vi.runAllTimersAsync();
    expect(Object.keys(disk.saved.workspaces).sort()).toEqual(["medspa", "roofing"]);
    expect(disk.saved.workspaces.medspa.roi.avgTicket).toBe(700);
  });

  it("show what the other one did, each in its own industry", async () => {
    const one = await openTab();
    const two = await openTab();
    const [leadId] = one.pulse().workspaces.roofing.board.quoted;
    one.pulse().moveLead(leadId, "won");
    one.pulse().setProspect({ business: "Test & Sons" });
    two.pulse().setVertical("cleaning");
    await vi.runAllTimersAsync();
    const { cleaning } = two.pulse().workspaces;
    const { writes } = disk;
    two.hear();
    one.hear();
    await vi.runAllTimersAsync();
    expect(two.leads()[leadId].stage).toBe("won");
    expect(two.pulse().prospect.business).toBe("Test & Sons");
    expect(two.pulse().verticalId).toBe("cleaning");
    expect(two.pulse().workspaces.cleaning).toBe(cleaning);
    expect(one.pulse().verticalId).toBe("roofing");
    /* Taking over is not a change, or they would go on for ever. */
    expect(disk.writes).toBe(writes);
  });

  it("start over together", async () => {
    const one = await openTab();
    const two = await openTab();
    const [leadId] = one.pulse().workspaces.roofing.board.quoted;
    one.pulse().moveLead(leadId, "won");
    await vi.runAllTimersAsync();
    two.hear();
    disk.items.clear();
    two.hear(null);
    expect(two.leads()[leadId].stage).toBe("quoted");
    two.leave();
    expect(disk.items.size).toBe(0);
  });

  it("ignore what other programs on this address save", async () => {
    const tab = await openTab();
    const { workspaces } = tab.pulse();
    tab.hear("some-other-key");
    expect(tab.pulse().workspaces).toBe(workspaces);
  });
});

describe("a tab that stays open", () => {
  it("has fresh leads again when somebody comes back to it", async () => {
    const tab = await openTab();
    const [leadId] = tab.pulse().workspaces.roofing.board.quoted;
    tab.pulse().moveLead(leadId, "won");
    await settle();
    const { workspaces } = tab.pulse();

    vi.setSystemTime(NOW + 20 * MINUTE);
    tab.focus();
    expect(tab.pulse().workspaces).toBe(workspaces);

    vi.setSystemTime(NOW + 2 * DAY);
    tab.show("hidden");
    expect(tab.pulse().workspaces).toBe(workspaces);
    tab.show("visible");
    expect(newestAge(tab)).toBeLessThan(10 * MINUTE);
    expect(tab.leads()[leadId].stage).toBe("won");
    const { writes } = disk;
    await vi.runAllTimersAsync();
    expect(disk.writes).toBe(writes);
  });

  it("does not change anything under somebody who is presenting", async () => {
    const tab = await openTab();
    const { workspaces } = tab.pulse();
    tab.useUi.setState({ presenting: true });
    vi.setSystemTime(NOW + 2 * DAY);
    tab.focus();
    expect(tab.pulse().workspaces).toBe(workspaces);
  });
});
