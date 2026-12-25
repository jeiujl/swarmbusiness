import { describe, expect, it } from "vitest";
import { ENGINE_NAME } from "@/lib/engine";
import { addMs, fromLocal, HOUR } from "@/lib/time";
import type { Command, CommandOf } from "@/lib/workspace/commands";
import { AGENTS, IFEOMA, MARISOL, rulesWith, vendor, VENDORS } from "../engine/support";
import { approve, emptyWorkspace, lastEvent, publish, refusal, run, submit } from "./support";

const at = fromLocal("2026-06-02 10:00");
const later = addMs(at, HOUR);

/** Two first purchases in review, and one the rules approved for being small. */
const waiting = run(
  emptyWorkspace(),
  submit({ id: "REQ-1001", submittedAt: at }),
  submit({
    id: "REQ-1002",
    submittedAt: at,
    vendorId: "tokenquay",
    category: "api-credits",
    item: "LLM API credits",
    itemKey: "llm-credits",
    amountCents: 700_00,
  }),
  submit({
    id: "REQ-1003",
    submittedAt: at,
    vendorId: "github",
    item: "Runner minutes",
    itemKey: "runner-minutes",
    amountCents: 300_00,
  }),
);

describe("publishPolicy", () => {
  it("raises the version and keeps every earlier one", () => {
    const data = run(waiting, publish({ duplicateWindow: { days: 30 } }, later, {}, " Longer window for the audit. "));
    expect(data.policy).toEqual({
      version: 2,
      publishedAt: later,
      publishedBy: "Tobias Lindqvist",
      note: "Longer window for the audit.",
      rules: rulesWith({ duplicateWindow: { days: 30 } }),
      approvals: { secondApproverAboveCents: 10_000_00 },
    });
    expect(data.policyHistory).toEqual([waiting.policy, data.policy]);
    expect(data.clock).toBe(later);
  });

  it("writes what changed to the audit log, a line for each change", () => {
    const budgets = { ...rulesWith().monthlyBudget.budgetsCents, travel: 8_000_00 };
    const data = run(
      waiting,
      publish({ duplicateWindow: { days: 30 }, monthlyBudget: { budgetsCents: budgets } }, later, {}, "Audit season."),
    );
    expect(lastEvent(data)).toMatchObject({
      kind: "policy.published",
      actor: { type: "person", name: "Tobias Lindqvist" },
      summary: "Tobias Lindqvist published version 2 of the policy.",
      detail:
        "Audit season.\nBudget for the Travel Desk Agent: $8,000, was $9,000.\nDuplicate window: 30 days, was 14 days.",
    });
  });

  it("refuses a draft that changes nothing or cannot work", () => {
    expect(refusal(waiting, publish({}, later))).toMatchObject({
      code: "invalid",
      message: "This draft is the same as the live policy, so there is nothing to publish.",
    });
    expect(refusal(waiting, publish({ duplicateWindow: { days: 0 } }, later))).toMatchObject({
      code: "invalid",
      message: "Enter a whole number of days from 1 to 365.",
    });
    expect(
      refusal(waiting, { ...publish({ duplicateWindow: { days: 9 } }, later), reviewerId: "nobody" } as Command).code,
    ).toBe("not_found");
  });

  it("does not follow later edits to the draft it was given", () => {
    const rules = rulesWith({ duplicateWindow: { days: 30 } });
    const data = run(waiting, publish({}, later, { rules }));
    rules.duplicateWindow.days = 99;
    expect(data.policy.rules.duplicateWindow.days).toBe(30);
  });

  it("scores waiting requests again and records the ones that moved", () => {
    const data = run(waiting, publish({ newVendor: { thresholdCents: 2_000_00 } }, later));
    expect(data.evaluations["REQ-1001"]).toMatchObject({ decision: "APPROVE", policyVersion: 2, evaluatedAt: later });
    expect(data.evaluations["REQ-1002"]).toMatchObject({
      decision: "REVIEW",
      triggered: ["approvedVendors"],
      policyVersion: 2,
    });

    const [first, second] = data.audit.slice(-2);
    expect(first).toMatchObject({
      kind: "request.rescored",
      actor: { type: "engine", name: ENGINE_NAME },
      summary:
        "Under version 2 of the policy, the rules approved the Dev Infra Agent's $1,200.00 purchase from Datadog, which was waiting for review.",
      requestId: "REQ-1001",
      decision: "APPROVE",
      usdCents: 1_200_00,
    });
    expect(first.detail).toMatch(/Simulated payment SIM-1001\.$/);
    expect(second).toMatchObject({
      kind: "request.rescored",
      summary:
        "Under version 2 of the policy, the Dev Infra Agent's $700.00 purchase from Tokenquay still needs a person, for different reasons.",
      decision: "REVIEW",
    });
  });

  it("leaves decided requests exactly as they were", () => {
    const decided = run(waiting, approve("REQ-1001", later));
    const data = run(decided, publish({ transactionLimit: { reviewAboveCents: 100_00 } }, later));
    expect(data.evaluations["REQ-1001"]).toBe(decided.evaluations["REQ-1001"]);
    expect(data.evaluations["REQ-1003"]).toBe(decided.evaluations["REQ-1003"]);
  });

  it("stays quiet about a waiting request whose reasons did not change", () => {
    const data = run(waiting, publish({ businessHours: { startHour: 6 } }, later));
    expect(data.audit.slice(waiting.audit.length).map((event) => event.kind)).toEqual(["policy.published"]);
    expect(data.evaluations["REQ-1001"]).toMatchObject({ policyVersion: 2, evaluatedAt: later });
  });
});

describe("setVendorStatus", () => {
  const change = (vendorId: string, status: "approved" | "unknown" | "blocked", note = "Papers checked."): Command => ({
    type: "setVendorStatus",
    vendorId,
    status,
    note,
    reviewerId: IFEOMA.id,
    at: later,
  });

  it("records who changed the status, when and why", () => {
    const data = run(waiting, change("tokenquay", "approved", "Checked their reseller agreement."));
    expect(data.vendors.tokenquay).toEqual({
      ...VENDORS.tokenquay,
      status: "approved",
      statusChangedAt: later,
      statusChangedBy: "Ifeoma Okafor",
    });
    expect(data.audit[waiting.audit.length]).toMatchObject({
      kind: "vendor.status",
      summary: "Ifeoma Okafor added Tokenquay to the approved list.",
      detail: "Checked their reseller agreement.",
      vendorId: "tokenquay",
    });
  });

  it("says which list a vendor left", () => {
    expect(lastEvent(run(waiting, change("notion", "unknown"))).summary).toBe(
      "Ifeoma Okafor took Notion off the approved list.",
    );
    expect(lastEvent(run(waiting, change("leadmoor", "unknown"))).summary).toBe(
      "Ifeoma Okafor took Leadmoor Direct off the blocked list.",
    );
    expect(lastEvent(run(waiting, change("notlon", "blocked"))).summary).toBe(
      "Ifeoma Okafor added Notlon to the blocked list.",
    );
  });

  it("scores that vendor's waiting requests again, and nobody else's", () => {
    const blocked = run(waiting, change("tokenquay", "blocked"));
    expect(blocked.evaluations["REQ-1002"].decision).toBe("DENY");
    expect(blocked.evaluations["REQ-1001"]).toBe(waiting.evaluations["REQ-1001"]);
    expect(lastEvent(blocked)).toMatchObject({
      kind: "request.rescored",
      summary:
        "With Tokenquay on the blocked list, the rules denied the Dev Infra Agent's $700.00 purchase from Tokenquay, which was waiting for review.",
      decision: "DENY",
    });
  });

  it("refuses a vendor that does not exist or already has the status", () => {
    expect(refusal(waiting, change("nobody", "approved")).code).toBe("not_found");
    expect(refusal(waiting, change("notion", "approved"))).toMatchObject({
      code: "conflict",
      message: "Notion is already on the approved list.",
    });
    expect(refusal(waiting, change("leadmoor", "blocked"))).toMatchObject({
      code: "conflict",
      message: "Leadmoor Direct is already on the blocked list.",
    });
    expect(refusal(waiting, change("notlon", "unknown"))).toMatchObject({
      code: "conflict",
      message: "Notlon is already off both lists.",
    });
  });
});

describe("vendor records", () => {
  it("updates a risk note without touching the status", () => {
    const command: Command = {
      type: "editVendorNote",
      vendorId: "tokenquay",
      riskNote: " Reseller, no contract on file. ",
      riskLevel: "high",
      reviewerId: MARISOL.id,
      at: later,
    };
    const data = run(waiting, command);
    expect(data.vendors.tokenquay).toEqual({
      ...VENDORS.tokenquay,
      riskNote: "Reseller, no contract on file.",
      riskLevel: "high",
    });
    expect(lastEvent(data)).toMatchObject({
      kind: "vendor.note",
      summary: "Marisol Vega updated the risk note for Tokenquay.",
      detail: "Risk: high, was medium.\nReseller, no contract on file.",
    });
    expect(lastEvent(run(data, { ...command, riskNote: "" })).detail).toBe("The note was cleared.");
    expect(refusal(data, command)).toMatchObject({
      code: "invalid",
      message: "Change the note or the risk level first.",
    });
  });

  it("adds a vendor, stamped with who added it", () => {
    const added = vendor("harborlane", "Harborlane Supply", {
      status: "unknown",
      riskNote: "Asked for by the yard team.",
    });
    const command: Command = { type: "addVendor", vendor: added, reviewerId: IFEOMA.id, at: later };
    const data = run(waiting, command);
    expect(data.vendors.harborlane).toEqual({ ...added, statusChangedAt: later, statusChangedBy: "Ifeoma Okafor" });
    expect(lastEvent(data)).toMatchObject({
      kind: "vendor.added",
      summary: "Ifeoma Okafor added Harborlane Supply as a vendor, not yet on the approved list.",
      detail: "Asked for by the yard team.",
      vendorId: "harborlane",
    });
    expect(run(data, submit({ vendorId: "harborlane", submittedAt: later })).order).toHaveLength(4);
  });

  it("refuses a vendor that is already listed under that id or name, or has no name", () => {
    const refused = (item: ReturnType<typeof vendor>) => {
      const { code, message } = refusal(waiting, { type: "addVendor", vendor: item, reviewerId: IFEOMA.id, at: later });
      return `${code}: ${message}`;
    };
    expect(refused(vendor("notion", "Notion Labs"))).toBe('conflict: There is already a vendor with the id "notion".');
    expect(refused(vendor("notion-2", " NOTION "))).toBe("conflict: Notion is already listed as a vendor.");
    expect(refused(vendor("blank", " "))).toBe("invalid: Enter the vendor's name.");
    expect(refused(vendor(" ", "Harborlane Supply"))).toBe("invalid: The vendor needs an id.");
    expect(
      refused(
        vendor("odd", "Odd Range", {
          typicalPrice: { lowCents: 50_00, highCents: 10_00, cycle: "monthly", per: "month" },
        }),
      ),
    ).toBe("invalid: The usual price has to run from a lower to a higher amount.");
  });
});

describe("setAgentFrozen", () => {
  const freeze = (frozen: boolean, agentId = "dev-infra", note = "Two odd orders today."): Command => ({
    type: "setAgentFrozen",
    agentId,
    frozen,
    note,
    reviewerId: MARISOL.id,
    at: later,
  });

  it("stops the agent's next purchase but leaves its waiting requests for a person", () => {
    const data = run(waiting, freeze(true));
    expect(data.agents["dev-infra"]).toEqual({ ...AGENTS["dev-infra"], frozen: true });
    expect(data.evaluations).toBe(waiting.evaluations);
    expect(lastEvent(data)).toMatchObject({
      kind: "agent.frozen",
      summary: "Marisol Vega froze the Dev Infra Agent.",
      detail: "Two odd orders today.",
      agentId: "dev-infra",
    });
    const next = submit({ submittedAt: later, amountCents: 10_00 });
    expect(run(data, next).evaluations[next.request.id].decision).toBe("DENY");
    expect(run(data, approve("REQ-1001", later)).reviews["REQ-1001"].verdict).toBe("APPROVED");
  });

  it("still leaves them for a person when the policy or their vendor changes afterwards", () => {
    const frozen = run(waiting, freeze(true));
    const stricter = run(frozen, publish({ duplicateWindow: { days: 30 } }, later));
    expect(stricter.evaluations["REQ-1001"]).toMatchObject({
      decision: "REVIEW",
      triggered: ["newVendor"],
      policyVersion: 2,
    });
    const listed = run(frozen, {
      type: "setVendorStatus",
      vendorId: "tokenquay",
      status: "approved",
      note: "Checked their reseller agreement.",
      reviewerId: IFEOMA.id,
      at: later,
    });
    expect(listed.evaluations["REQ-1002"]).toMatchObject({ decision: "REVIEW", triggered: ["newVendor"] });
  });

  it("unfreezes, and refuses what is already so", () => {
    const frozen = run(waiting, freeze(true));
    const thawed = run(frozen, freeze(false, "dev-infra", " Both orders were real. "));
    expect(thawed.agents["dev-infra"].frozen).toBe(false);
    expect(lastEvent(thawed)).toMatchObject({
      kind: "agent.unfrozen",
      summary: "Marisol Vega unfroze the Dev Infra Agent.",
      detail: "Both orders were real.",
    });
    expect(refusal(frozen, freeze(true))).toMatchObject({
      code: "conflict",
      message: "The Dev Infra Agent is already frozen.",
    });
    expect(refusal(thawed, freeze(false))).toMatchObject({
      code: "conflict",
      message: "The Dev Infra Agent is not frozen.",
    });
    expect(refusal(waiting, freeze(true, "nobody")).code).toBe("not_found");
  });
});

describe("a change to the controls", () => {
  const blank = { note: "  ", reviewerId: MARISOL.id, at: later };

  it("needs its reason on record", () => {
    const { draft } = publish({ duplicateWindow: { days: 30 } }, later) as CommandOf<"publishPolicy">;
    expect(refusal(waiting, { type: "publishPolicy", draft, ...blank })).toMatchObject({
      code: "note_required",
      message: "Add a note saying why the policy changes.",
    });
    expect(
      refusal(waiting, { type: "setVendorStatus", vendorId: "tokenquay", status: "approved", ...blank }),
    ).toMatchObject({ code: "note_required", message: "Add a note saying why Tokenquay changes status." });
    expect(refusal(waiting, { type: "setAgentFrozen", agentId: "dev-infra", frozen: true, ...blank })).toMatchObject({
      code: "note_required",
      message: "Add a note saying why you freeze the Dev Infra Agent.",
    });
    const frozen = run(waiting, { type: "setAgentFrozen", agentId: "dev-infra", frozen: true, ...blank, note: "Odd orders." });
    expect(refusal(frozen, { type: "setAgentFrozen", agentId: "dev-infra", frozen: false, ...blank }).message).toBe(
      "Add a note saying why you unfreeze the Dev Infra Agent.",
    );
  });

  it("is refused for a better reason first, when there is one", () => {
    const { rules, approvals } = waiting.policy;
    expect(refusal(waiting, { type: "publishPolicy", draft: { rules, approvals }, ...blank }).message).toBe(
      "This draft is the same as the live policy, so there is nothing to publish.",
    );
    expect(refusal(waiting, { type: "setVendorStatus", vendorId: "notion", status: "approved", ...blank }).code).toBe(
      "conflict",
    );
  });
});

describe("recordExport", () => {
  it("notes who took a copy of what", () => {
    const command: Command = {
      type: "recordExport",
      label: "Audit log, June 2026 (CSV)",
      reviewerId: MARISOL.id,
      at: later,
    };
    expect(lastEvent(run(waiting, command))).toMatchObject({
      kind: "export.created",
      summary: "Marisol Vega created an export: Audit log, June 2026 (CSV).",
      detail: null,
    });
    expect(refusal(waiting, { ...command, label: " " })).toMatchObject({ code: "invalid" });
  });
});
