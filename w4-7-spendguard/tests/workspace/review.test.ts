import { describe, expect, it } from "vitest";
import { verifyChain } from "@/lib/audit";
import { addMs, fromLocal, HOUR, MINUTE } from "@/lib/time";
import type { WorkspaceData } from "@/lib/types";
import { IFEOMA, MARISOL, TOBIAS } from "../engine/support";
import { approve, deny, emptyWorkspace, lastEvent, publish, refusal, run, submit } from "./support";

const at = fromLocal("2026-06-02 10:00");
const later = addMs(at, HOUR);

/** One request in review for $1,200 (a first purchase), one for $12,000 and one the rules denied. */
const waiting = run(
  emptyWorkspace(),
  submit({ id: "REQ-1001", submittedAt: at }),
  submit({
    id: "REQ-1002",
    submittedAt: at,
    vendorId: "dell",
    agentId: "fleet-ops",
    category: "hardware",
    itemKey: "yard-cameras",
    amountCents: 12_000_00,
  }),
  submit({ id: "REQ-1003", submittedAt: at, vendorId: "leadmoor" }),
);

const decision = (data: WorkspaceData, id: string) => data.evaluations[id].decision;

describe("approve and deny", () => {
  it("starts from requests that are really waiting", () => {
    expect([decision(waiting, "REQ-1001"), decision(waiting, "REQ-1002"), decision(waiting, "REQ-1003")]).toEqual([
      "REVIEW",
      "REVIEW",
      "DENY",
    ]);
  });

  it("records an approval with its reason, reviewer and simulated payment", () => {
    const data = run(waiting, approve("REQ-1001", later, MARISOL.id, "  Finance signed off the plan in May.\n"));
    expect(data.reviews["REQ-1001"]).toEqual({
      requestId: "REQ-1001",
      verdict: "APPROVED",
      reviewer: MARISOL,
      note: "Finance signed off the plan in May.",
      at: later,
    });
    expect(data.evaluations["REQ-1001"]).toBe(waiting.evaluations["REQ-1001"]);
    expect(data.clock).toBe(later);
    expect(lastEvent(data)).toMatchObject({
      kind: "review.approved",
      at: later,
      actor: { type: "person", name: "Marisol Vega", title: "Controller" },
      summary: "Marisol Vega approved the Dev Infra Agent's $1,200.00 purchase from Datadog.",
      detail: "Finance signed off the plan in May.\nSimulated payment SIM-1001.",
      requestId: "REQ-1001",
      vendorId: "datadog",
      agentId: "dev-infra",
      decision: "APPROVE",
      confidence: null,
      usdCents: 1_200_00,
    });
  });

  it("records a denial, which releases nothing", () => {
    const data = run(waiting, deny("REQ-1001", later, IFEOMA.id, "We already pay for this."));
    expect(data.reviews["REQ-1001"]).toMatchObject({ verdict: "DENIED", reviewer: IFEOMA });
    expect(lastEvent(data)).toMatchObject({
      kind: "review.denied",
      summary: "Ifeoma Okafor denied the Dev Infra Agent's $1,200.00 purchase from Datadog.",
      detail: "We already pay for this.",
      decision: "DENY",
    });
  });

  it("insists on a note, for either verdict", () => {
    for (const note of ["", "   ", "\n\t"]) {
      expect(refusal(waiting, approve("REQ-1001", later, MARISOL.id, note))).toMatchObject({
        code: "note_required",
        message: "Add a note saying why you approve this purchase.",
      });
      expect(refusal(waiting, deny("REQ-1001", later, MARISOL.id, note))).toMatchObject({
        code: "note_required",
        message: "Add a note saying why you deny this purchase.",
      });
    }
  });

  it("only decides what is still waiting", () => {
    const approved = run(waiting, approve("REQ-1001", later));
    const refused = (data: WorkspaceData, id: string) => {
      const { code, message } = refusal(data, deny(id, later, TOBIAS.id));
      return `${code}: ${message}`;
    };
    expect(refused(approved, "REQ-1001")).toBe("not_waiting: Marisol Vega already approved REQ-1001.");
    expect(refused(waiting, "REQ-1003")).toBe("not_waiting: REQ-1003 is not waiting for review. The rules denied it.");
    expect(refused(waiting, "REQ-7777")).toBe('not_found: There is no request "REQ-7777" in this workspace.');
    expect(refusal(waiting, approve("REQ-1001", later, "night-shift"))).toMatchObject({
      code: "not_found",
      message: 'There is no reviewer "night-shift" in this workspace.',
    });
  });

  it("dates a decision no earlier than the last event", () => {
    const data = run(waiting, approve("REQ-1001", addMs(at, -HOUR)));
    expect(data.reviews["REQ-1001"].at).toBe(at);
    expect(lastEvent(data).at).toBe(at);
  });
});

describe("the second approver", () => {
  const first = run(waiting, approve("REQ-1002", later, MARISOL.id, "Matches the quote."));

  it("holds a large purchase after the first approval", () => {
    expect(first.reviews["REQ-1002"]).toBeUndefined();
    expect(first.caseEvents["REQ-1002"]).toEqual([
      {
        id: "REQ-1002-1",
        requestId: "REQ-1002",
        kind: "first-approval",
        by: { type: "person", name: "Marisol Vega", title: "Controller" },
        at: later,
        text: "Matches the quote.",
      },
    ]);
    expect(lastEvent(first)).toMatchObject({
      kind: "review.first-approval",
      summary: "Marisol Vega gave the first of two approvals for the Fleet Ops Agent's $12,000.00 purchase from Dell.",
      detail: "Matches the quote.",
      decision: null,
    });
  });

  it("needs somebody else to release it", () => {
    expect(refusal(first, approve("REQ-1002", later))).toMatchObject({
      code: "same_reviewer",
      message: "You gave the first approval. Someone else has to approve this purchase as well.",
    });
    const data = run(first, approve("REQ-1002", addMs(later, MINUTE), TOBIAS.id, "Within the yard budget."));
    expect(data.reviews["REQ-1002"]).toMatchObject({ verdict: "APPROVED", reviewer: TOBIAS });
    expect(lastEvent(data)).toMatchObject({
      kind: "review.approved",
      summary: "Tobias Lindqvist gave the second approval for the Fleet Ops Agent's $12,000.00 purchase from Dell.",
      detail: "Within the yard budget.\nSimulated payment SIM-1002.",
    });
    expect(verifyChain(data.audit).ok).toBe(true);
  });

  it("lets anyone deny it, before or after the first approval", () => {
    expect(run(waiting, deny("REQ-1002", later)).reviews["REQ-1002"].verdict).toBe("DENIED");
    expect(run(first, deny("REQ-1002", later, TOBIAS.id)).reviews["REQ-1002"].verdict).toBe("DENIED");
    expect(run(first, deny("REQ-1002", later, MARISOL.id)).reviews["REQ-1002"].verdict).toBe("DENIED");
  });

  it("starts just above the limit, and follows the live policy", () => {
    const camera = {
      vendorId: "dell",
      agentId: "fleet-ops",
      category: "hardware",
      itemKey: "yard-cameras",
      submittedAt: at,
    } as const;
    const data = run(
      emptyWorkspace(),
      submit({ ...camera, id: "REQ-1001", amountCents: 10_000_00 }),
      submit({ ...camera, id: "REQ-1002", amountCents: 10_000_01, itemKey: "dock-doors" }),
    );
    expect(run(data, approve("REQ-1001", later)).reviews["REQ-1001"].verdict).toBe("APPROVED");
    const held = run(data, approve("REQ-1002", later));
    expect(held.reviews["REQ-1002"]).toBeUndefined();

    const turnedOff = run(held, publish({}, later, { approvals: { secondApproverAboveCents: null } }));
    expect(run(turnedOff, approve("REQ-1002", later)).reviews["REQ-1002"].verdict).toBe("APPROVED");
  });
});
