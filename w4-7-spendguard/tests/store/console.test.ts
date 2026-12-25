// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { outcomeOf, waitingList } from "@/lib/analytics";
import { DEMO_NOW } from "@/lib/data/company";
import { INCOMING } from "@/lib/data/incoming";
import { LEDGER } from "@/lib/data/ledger";
import { SCENARIOS } from "@/lib/data/scenarios";
import type { ManualPurchase } from "@/lib/data/manual";
import { POLICY_PRESETS } from "@/lib/policy/presets";
import type { RequestResult } from "@/lib/store";
import { formatTime } from "@/lib/time";
import { idOf } from "../data/support";
import { arrivedId, SEED, startEachTestFresh, state } from "./support";

startEachTestFresh();

function idFrom(result: RequestResult): string {
  if (!result.ok) throw new Error(result.message);
  return result.requestId;
}

const purchase: ManualPurchase = {
  agentId: "procurement", vendorId: "staples", category: "office",
  item: "Whiteboard markers, 6 packs", itemKey: "whiteboard-markers",
  amountCents: 41_94, currency: "USD", billingCycle: "one-time",
  justification: "The meeting rooms are out of markers that write.",
};

describe("opening the demo", () => {
  it("shows the seed, with the controller signed in and the feed paused", () => {
    expect(state().data).toBe(SEED);
    expect(state().data.clock).toBe(DEMO_NOW);
    expect(state().reviewerId).toBe("marisol-vega");
    expect(state().feed).toEqual({ playing: false, arrived: [], remaining: INCOMING.length, latestId: null });
    expect(state()).toMatchObject({ ready: true, notice: null, commands: [] });
  });
});

describe("scripted requests", () => {
  it("arrive in the order of the script until none are left", () => {
    const ids = INCOMING.map(() => idFrom(state().arriveNext()));
    expect(ids[0]).toBe(`REQ-${1001 + LEDGER.length}`);
    expect(new Set(ids).size).toBe(INCOMING.length);
    expect(state().feed.arrived.map(({ key }) => key)).toEqual(INCOMING.map(({ key }) => key));
    expect(state().feed).toMatchObject({ remaining: 0, latestId: ids[ids.length - 1] });
    expect(state().arriveNext()).toEqual({
      ok: false, message: "Every scripted request has arrived. Reset the demo to play them again.",
    });
  });

  it("move the demo clock on", () => {
    state().arriveNext();
    expect(formatTime(state().data.clock)).toBe("10:43 AM");
  });

  it("can be called up by scenario, once each", () => {
    const id = idFrom(state().arriveScenario("duplicate-credits"));
    expect(state().data.evaluations[id]).toMatchObject({ decision: "REVIEW", confidence: 62 });
    expect(formatTime(state().data.requests[id].submittedAt)).toBe("10:42 AM");
    expect(state().arriveScenario("duplicate-credits")).toEqual({ ok: true, requestId: id });
    expect(state().feed.arrived).toHaveLength(1);
  });

  it("skip whatever a scenario already brought in, and still find what it points to", () => {
    const hero = idFrom(state().arriveScenario("duplicate-credits"));
    for (let left = INCOMING.length - 1; left > 0; left -= 1) idFrom(state().arriveNext());
    expect(state().feed.remaining).toBe(0);
    expect(state().feed.arrived.filter(({ requestId }) => requestId === hero)).toHaveLength(1);
    expect(state().feed.arrived[0].key).toBe("tokenquay-credits");
  });

  it("come out the same as in the script when every scenario is picked from the menu instead", () => {
    for (const { key } of SCENARIOS) idFrom(state().arriveScenario(key));
    expect(state().feed.arrived).toHaveLength(SCENARIOS.length);
    const decisions = SCENARIOS.map(({ entryKey }) => state().data.evaluations[arrivedId(entryKey)].decision);
    expect(decisions.filter((decision) => decision === "APPROVE")).toHaveLength(3);
    expect(decisions.filter((decision) => decision === "DENY")).toHaveLength(5);
    expect(decisions.filter((decision) => decision === "REVIEW")).toHaveLength(10);
  });
});

describe("people's decisions", () => {
  it("approve a purchase under the signed-in reviewer's name, one minute later", () => {
    const id = idOf("ice-melt");
    expect(state().approve(id, "Snow is forecast for Saturday.")).toEqual({ ok: true });
    expect(outcomeOf(state().data, id)).toBe("approved-by-reviewer");
    expect(state().data.reviews[id]).toMatchObject({ verdict: "APPROVED", note: "Snow is forecast for Saturday." });
    expect(formatTime(state().data.clock)).toBe("10:41 AM");
    expect(state().data.audit.at(-1)?.actor.name).toBe("Marisol Vega");
  });

  it("need a note to deny, and say so without changing anything", () => {
    const [{ request }] = waitingList(SEED);
    const before = state().data;
    const refused = state().deny(request.id, "  ");
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.message).toMatch(/^[A-Z].*\.$/);
    expect(state().data).toBe(before);
    expect(state().commands).toEqual([]);
    expect(state().deny(request.id, "Not this quarter.")).toEqual({ ok: true });
    expect(outcomeOf(state().data, request.id)).toBe("denied-by-reviewer");
  });

  it("take two different people above $10,000", () => {
    const id = idFrom(state().arriveScenario("two-approvers"));
    expect(state().approve(id, "Matches the starter list.")).toEqual({ ok: true });
    expect(outcomeOf(state().data, id)).toBe("waiting");
    expect(waitingList(state().data).find(({ request }) => request.id === id)?.firstApproval?.by.name).toBe("Marisol Vega");
    expect(state().approve(id, "Again.").ok).toBe(false);

    expect(state().switchReviewer("tobias-lindqvist")).toEqual({ ok: true });
    expect(state().approve(id, "Agreed.")).toEqual({ ok: true });
    expect(outcomeOf(state().data, id)).toBe("approved-by-reviewer");
  });

  it("cannot be made twice, or on a request that does not exist", () => {
    const [{ request }] = waitingList(SEED);
    state().deny(request.id, "No.");
    for (const result of [state().approve(request.id, "Yes after all."), state().approve("REQ-9999", "Fine.")]) {
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/^[A-Z].*\.$/);
    }
  });

  it("only come from the workspace's own reviewers", () => {
    expect(state().switchReviewer("nobody"))
      .toEqual({ ok: false, message: "That person is not a reviewer in this workspace." });
    expect(state().reviewerId).toBe("marisol-vega");
  });
});

describe("other changes", () => {
  it("check a purchase typed in by hand like any other", () => {
    const id = idFrom(state().submit(purchase));
    expect(state().data.requests[id])
      .toMatchObject({ source: "manual", linkedRequestIds: [], renewalOf: null, amountCents: 41_94 });
    expect(state().data.evaluations[id].decision).toBe("APPROVE");
    expect(state().feed).toMatchObject({ arrived: [], latestId: null });
    const blocked = idFrom(state().submit({ ...purchase, vendorId: "perkwillow", category: "gift-cards" }));
    expect(state().data.evaluations[blocked].decision).toBe("DENY");
  });

  it("explain what is wrong with a purchase that cannot be submitted", () => {
    for (const wrong of [{ amountCents: 0 }, { agentId: "nobody" }, { vendorId: "nowhere" }]) {
      const result = state().submit({ ...purchase, ...wrong });
      expect(result.ok, JSON.stringify(wrong)).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/^[A-Z].*\.$/);
    }
    expect(state().commands).toEqual([]);
  });

  it("publish a policy that decides what comes next, and leaves the past alone", () => {
    const { rules, approvals } = state().data.policy;
    const draft = { approvals, rules: { ...rules, duplicateWindow: { ...rules.duplicateWindow, enabled: false } } };
    expect(state().publishPolicy({ rules, approvals }, "No change.")).toEqual({
      ok: false, message: "This draft is the same as the live policy, so there is nothing to publish.",
    });
    expect(state().publishPolicy(draft, "Trying the demo without the duplicate rule.")).toEqual({ ok: true });
    expect(state().data.policy).toMatchObject({ version: 4, publishedBy: "Marisol Vega" });
    const decided = SEED.order.filter((requestId) => outcomeOf(SEED, requestId) !== "waiting");
    expect(decided.every((requestId) => state().data.evaluations[requestId] === SEED.evaluations[requestId])).toBe(true);
    const id = idFrom(state().arriveScenario("duplicate-credits"));
    expect(state().data.evaluations[id].triggered).not.toContain("duplicateWindow");
  });

  it("decide waiting purchases at once when a new policy covers them", () => {
    const autonomy = POLICY_PRESETS.find(({ id }) => id === "more-autonomy");
    expect(autonomy).toBeDefined();
    if (!autonomy) return;
    expect(state().publishPolicy(autonomy.apply(state().data.policy), "Fewer routine reviews.")).toEqual({ ok: true });
    expect(outcomeOf(state().data, idOf("steer-tires"))).toBe("auto-approved");
    expect(waitingList(state().data)).toHaveLength(6);
  });

  it("approve a vendor, so its next request passes that rule", () => {
    expect(state().setVendorStatus("tokenquay", "approved", "Agreement signed.")).toEqual({ ok: true });
    expect(state().data.vendors.tokenquay).toMatchObject({ status: "approved", statusChangedBy: "Marisol Vega" });
    const id = idFrom(state().arriveScenario("duplicate-credits"));
    expect(state().data.evaluations[id].triggered).toContain("duplicateWindow");
    expect(state().data.evaluations[id].triggered).not.toContain("approvedVendors");
  });

  it("edit a vendor's risk note and add a vendor", () => {
    expect(state().editVendorNote("tokenquay", "Ifeoma has asked for a tax form.", "high")).toEqual({ ok: true });
    expect(state().data.vendors.tokenquay)
      .toMatchObject({ riskNote: "Ifeoma has asked for a tax form.", riskLevel: "high" });
    const added = state().addVendor({
      id: "brindlemark", name: "Brindlemark", domain: "brindlemark.example", category: "office",
      status: "unknown", riskLevel: "medium", riskNote: "Printed forms. No earlier purchases.",
      typicalPrice: { lowCents: 40_00, highCents: 300_00, cycle: "one-time", per: "order" },
    });
    expect(added).toEqual({ ok: true });
    expect(state().data.vendors.brindlemark)
      .toMatchObject({ statusChangedBy: "Marisol Vega", statusChangedAt: state().data.clock });
  });

  it("unfreeze an agent and record an export", () => {
    expect(state().setAgentFrozen("learning", false, "Dana found the bad prompt.")).toEqual({ ok: true });
    expect(state().data.agents.learning.frozen).toBe(false);
    expect(state().recordExport("Audit log, CSV")).toEqual({ ok: true });
    expect(state().data.audit.at(-1)).toMatchObject({ kind: "export.created" });
  });
});

describe("starting over", () => {
  it("puts everything back, whatever happened", () => {
    state().arriveNext();
    state().switchReviewer("ifeoma-okafor");
    state().setPlaying(true);
    state().resetDemo();
    expect(state().data).toBe(SEED);
    expect(state()).toMatchObject({ reviewerId: "marisol-vega", commands: [], notice: null, ready: true });
    expect(state().feed).toEqual({ playing: false, arrived: [], remaining: INCOMING.length, latestId: null });
  });
});
