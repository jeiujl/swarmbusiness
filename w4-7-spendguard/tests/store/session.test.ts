// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { verifyChain } from "@/lib/audit";
import { INCOMING } from "@/lib/data/incoming";
import { getSeed } from "@/lib/data/seed";
import { STORAGE_KEY, useConsole } from "@/lib/store";
import { restoreSession } from "@/lib/store/session";
import { idOf } from "../data/support";
import { arrivedId, freshTab, leaveBehind, leaveSession, reload, SEED, startEachTestFresh, state, stored } from "./support";

startEachTestFresh();

/** A session that uses every kind of change. */
function busySession(): void {
  for (let count = 0; count < 12; count += 1) state().arriveNext();
  state().approve(arrivedId("tokenquay-credits"), "Different team, different need.");
  state().deny(arrivedId("contact-list-december"), "Blocked for a reason.");
  const van = state().arriveScenario("two-approvers");
  if (!van.ok) throw new Error(van.message);
  state().approve(van.requestId, "First look is fine.");
  state().switchReviewer("tobias-lindqvist");
  state().approve(van.requestId, "Second approval.");
  const { rules } = state().data.policy;
  state().publishPolicy(
    {
      rules: { ...rules, confidenceFloor: { enabled: true, minimum: 60 } },
      approvals: { secondApproverAboveCents: 8_000_00 },
    },
    "Two people from $8,000 on.",
  );
  state().setVendorStatus("tokenquay", "blocked", "They would not send a tax form.");
  state().editVendorNote("notlon", "Not related to Notion.", "high");
  state().setAgentFrozen("learning", false, "Fixed.");
  state().recordExport("Spend Controls Report for December 2026, PDF");
}

const OPENING = { commands: [], reviewerId: "marisol-vega" };
const UNREADABLE = "The saved session could not be read, so the demo started over.";
const OUTDATED = "The demo data has changed since your last visit, so the demo started over.";

function expectFreshStart(notice: string | null): void {
  expect(state().data).toBe(SEED);
  expect(state()).toMatchObject({ ...OPENING, notice, ready: true });
}

describe("coming back later", () => {
  it("restores exactly what was there, with an intact audit chain", async () => {
    busySession();
    const before = state();
    await reload();
    expect(state().data).toEqual(before.data);
    expect(state().commands).toEqual(before.commands);
    expect(state().reviewerId).toBe("tobias-lindqvist");
    expect(state().feed).toEqual({ ...before.feed, latestId: null });
    expect(verifyChain(state().data.audit)).toEqual({ ok: true, checked: state().data.audit.length });
    expect(state().notice).toBeNull();
  });

  it("goes on from there", async () => {
    busySession();
    await reload();
    const next = state().arriveNext();
    expect(next.ok).toBe(true);
    expect(state().feed.arrived).toHaveLength(14);
    await reload();
    expect(state().feed.arrived).toHaveLength(14);
  });

  it("stores what happened, not the resulting data", () => {
    busySession();
    const text = localStorage.getItem(STORAGE_KEY) ?? "";
    expect(Object.keys(stored() ?? {}).toSorted()).toEqual(["arrived", "commands", "reviewerId", "seed"]);
    expect(text.length).toBeLessThan(30_000);
  });

  it("starts on the seed until the stored session is read, and does not overwrite it", () => {
    state().arriveNext();
    const saved = localStorage.getItem(STORAGE_KEY);
    freshTab();
    expect(state().data).toBe(SEED);
    expect(state().ready).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(saved);
  });

  it("does not keep playing the feed after a reload", async () => {
    state().setPlaying(true);
    state().arriveNext();
    expect(state().feed.playing).toBe(true);
    await reload();
    expect(state().feed.playing).toBe(false);
  });

  it("remembers a reset", async () => {
    busySession();
    state().resetDemo();
    await reload();
    expectFreshStart(null);
  });

  it("restores a session with the whole script in well under a second", async () => {
    while (state().feed.remaining > 0) state().arriveNext();
    const startedAt = performance.now();
    await reload();
    expect(performance.now() - startedAt).toBeLessThan(500);
    expect(state().feed.arrived).toHaveLength(INCOMING.length);
  });
});

describe("a stored session that cannot be used", () => {
  it("starts over with a notice when it is not a session at all", async () => {
    const notSessions = [
      "", "{", "null", "42", "[]", '"text"', "{}", '{"state":null}', '{"state":{"commands":[]},"version":1}',
    ];
    for (const text of notSessions) {
      leaveBehind(text);
      await reload();
      expectFreshStart(UNREADABLE);
    }
  });

  it("starts over when a command makes no sense or does not replay", async () => {
    const seed = getSeed().fingerprint;
    const submitted = (() => {
      state().arriveNext();
      return state().commands[0];
    })();
    const broken = [
      { commands: [{ type: "launch" }] },
      { commands: [{ type: "submit", request: null }] },
      { commands: [{ type: "submit", request: {} }] },
      { commands: [submitted, submitted] },
      {
        commands: [
          { type: "approve", requestId: "REQ-9999", reviewerId: "marisol-vega", note: "", at: "2026-12-17T15:41:00.000Z" },
        ],
      },
      { commands: [{ type: "approve", requestId: idOf("steer-tires") }] },
      { commands: "none" },
      { arrived: [{ key: "tokenquay-credits", requestId: "REQ-9999" }] },
      { arrived: [{ key: "tokenquay-credits", requestId: idOf("steer-tires") }] },
      { arrived: [{ key: 5 }] },
      { reviewerId: "nobody" },
      { reviewerId: null },
    ];
    for (const change of broken) {
      leaveSession({ seed, commands: [], arrived: [], reviewerId: "marisol-vega", ...change });
      await reload();
      expectFreshStart(UNREADABLE);
    }
  });

  it("starts over when it belongs to other demo data, or to a script that has changed", async () => {
    const older = { seed: "an older release" };
    const otherScript = { arrived: [{ key: "a-request-we-no-longer-play", requestId: "REQ-9999" }] };
    for (const change of [older, otherScript]) {
      leaveSession({ seed: getSeed().fingerprint, commands: [], arrived: [], reviewerId: "marisol-vega", ...change });
      await reload();
      expectFreshStart(OUTDATED);
    }
  });

  it("is replaced at once, so the notice does not come back", async () => {
    leaveBehind("not a session");
    await reload();
    expect(state().notice).toBe(UNREADABLE);
    expect(stored()).toMatchObject({ seed: getSeed().fingerprint, commands: [] });
    await reload();
    expectFreshStart(null);
  });

  it("can be dismissed, and the demo works as usual", async () => {
    leaveBehind("not a session");
    await reload();
    state().dismissNotice();
    expect(state().notice).toBeNull();
    expect(state().arriveNext().ok).toBe(true);
  });

  it("treats nothing stored as a first visit, not as a problem", () => {
    expect(restoreSession(undefined)).toMatchObject({ notice: null, commands: [] });
    expect(restoreSession(null).notice).toBe(UNREADABLE);
  });
});

describe("a browser that cannot store anything", () => {
  it("still runs the demo", async () => {
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    });
    try {
      expect(state().arriveNext().ok).toBe(true);
      expect(state().feed.arrived).toHaveLength(1);
    } finally {
      full.mockRestore();
    }
  });

  it("works when storage is blocked", async () => {
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Access is denied.", "SecurityError");
    });
    try {
      freshTab();
      await useConsole.persist.rehydrate();
      expect(state().ready).toBe(true);
      expect(state().arriveNext().ok).toBe(true);
    } finally {
      blocked.mockRestore();
    }
  });
});
