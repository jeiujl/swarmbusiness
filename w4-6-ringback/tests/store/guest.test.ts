// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarize } from "@/lib/metrics";
import type { GuestProfile } from "@/lib/types";
import {
  announceSave,
  finishedRun,
  NORTHLINE,
  openTab,
  REDCEDAR,
  store,
  stored,
  SUMMIT,
  type Tab,
  THURSDAY,
} from "./tab";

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

let tab: Tab;
beforeEach(async () => {
  window.localStorage.clear();
  tab = await openTab();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("putting a prospect on the demo", () => {
  it("adds their shop after the three and opens it", () => {
    tab.setGuest(BRAZOS);
    expect(tab.getShops().map(({ name }) => name)).toEqual([
      NORTHLINE.name,
      SUMMIT.name,
      REDCEDAR.name,
      "Brazos Bend Plumbing",
    ]);
    expect(tab.getActiveShop()).toMatchObject({ id: "guest", shortName: "Brazos Bend" });
    expect(tab.getSettings("guest").escalation.ownerName).toBe("Rosa");
    const { calls } = tab.getActivity("guest");
    expect(summarize(calls)).toMatchObject({ booked: 31, revenue: 17_175 });
    expect(tab.getActivity("guest")).toBe(tab.getActivity("guest"));
  });

  it("keeps its calls apart from those of the shop it came from", () => {
    tab.setGuest(BRAZOS);
    const guest = tab.getActiveShop();
    tab.recordRun(finishedRun(tab, guest, "burst-pipe"));
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    tab.updateJob("BB-4131", { note: "Side gate sticks" });
    expect(tab.getActivity("guest").jobs[0]).toMatchObject({
      id: "BB-4131",
      note: "Side gate sticks",
    });
    expect(tab.getActivity("northline").jobs[0]).toMatchObject({ id: "NL-4131" });
    expect(tab.getActivity("northline").jobs[0]?.note).not.toBe("Side gate sticks");
  });

  it("ignores one that is not enough to go on", () => {
    tab.setGuest({ ...BRAZOS, name: " " });
    expect(tab.getShops()).toHaveLength(3);
    expect(tab.getActiveShop().id).toBe("northline");
  });

  it("starts the next prospect from a clean board", () => {
    tab.setGuest(BRAZOS);
    tab.recordRun(finishedRun(tab, tab.getActiveShop(), "burst-pipe"));
    tab.updateJob("BB-4130", { note: "Side gate sticks" });
    tab.updateJob("NL-4130", { note: "Beware of the dog" });
    tab.updateSettings("guest", { serviceAreas: ["Zilker"] });
    tab.setGuest({ ...BRAZOS, name: "Bee Branch Plumbing", ownerName: "Al" });
    expect(tab.getActiveShop().code).toBe("BB");
    const { calls, jobs } = tab.getActivity("guest");
    expect(calls).toHaveLength(128);
    expect(jobs[0]?.note).not.toBe("Side gate sticks");
    expect(tab.getSettings("guest").serviceAreas).toEqual(["Hyde Park", "Zilker"]);
    expect(tab.getSettings("guest").escalation.ownerName).toBe("Al");
    // The demo shops keep what was done to them.
    expect(tab.getActivity("northline").jobs[0]?.note).toBe("Beware of the dog");
  });
});

describe("taking a prospect off again", () => {
  it("goes back to the first shop", () => {
    tab.setGuest(BRAZOS);
    tab.setGuest(null);
    expect(tab.getShops()).toHaveLength(3);
    expect(tab.getActiveShop().id).toBe("northline");
    tab.setActiveShop("guest");
    expect(tab.getActiveShop().id).toBe("northline");
  });

  it("does not move somebody who is looking at another shop", () => {
    tab.setGuest(BRAZOS);
    tab.setActiveShop("summit");
    tab.setGuest(null);
    expect(tab.getActiveShop().id).toBe("summit");
  });
});

describe("what lasts", () => {
  it("is there after a reload, and the day after", async () => {
    tab.setGuest(BRAZOS);
    tab.updateSettings("guest", { serviceAreas: ["Zilker"] });
    tab.recordRun(finishedRun(tab, tab.getActiveShop(), "burst-pipe"));

    const reloaded = await openTab();
    expect(reloaded.getActiveShop().name).toBe("Brazos Bend Plumbing");
    expect(reloaded.getSettings("guest").serviceAreas).toEqual(["Zilker"]);
    expect(reloaded.getActivity("guest").calls).toHaveLength(129);

    const tomorrow = await openTab(THURSDAY);
    expect(tomorrow.getActiveShop().name).toBe("Brazos Bend Plumbing");
    expect(tomorrow.getActivity("guest").calls).toHaveLength(128);
  });

  it("survives a reset of the demo, without anything that was done to it", () => {
    tab.setGuest(BRAZOS);
    tab.updateSettings("guest", { serviceAreas: ["Zilker"] });
    tab.recordRun(finishedRun(tab, tab.getActiveShop(), "burst-pipe"));
    tab.resetDemo();
    expect(tab.getActiveShop().name).toBe("Brazos Bend Plumbing");
    expect(tab.getActivity("guest").calls).toHaveLength(128);
    expect(tab.getSettings("guest").serviceAreas).toEqual(["Hyde Park", "Zilker"]);
  });

  it("reaches another window without redrawing it when nothing changed", async () => {
    tab.setGuest(BRAZOS);
    const other = await openTab();
    const before = other.getActiveShop();
    announceSave();
    expect(other.getActiveShop()).toBe(before);
    tab.setGuest({ ...BRAZOS, name: "Bee Branch Plumbing" });
    announceSave();
    expect(other.getActiveShop().name).toBe("Bee Branch Plumbing");
  });

  it("drops a shop that was damaged in storage, and everything that hung on it", async () => {
    tab.setGuest(BRAZOS);
    tab.recordRun(finishedRun(tab, tab.getActiveShop(), "burst-pipe"));
    const { state } = stored();
    store({ ...state, guest: { ...BRAZOS, trade: "catering" } });
    const reloaded = await openTab();
    expect(reloaded.getShops()).toHaveLength(3);
    expect(reloaded.getActiveShop().id).toBe("northline");
    expect(reloaded.getActivity("northline").calls).toHaveLength(128);
  });
});
