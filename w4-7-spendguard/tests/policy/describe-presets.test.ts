import { describe, expect, it } from "vitest";
import { simulate } from "@/lib/engine";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { diffPolicies } from "@/lib/policy/diff";
import { POLICY_PRESETS, type PolicyPreset } from "@/lib/policy/presets";
import { validateDraft } from "@/lib/policy/validate";
import type { Decision, PolicyDraft, PolicyRules } from "@/lib/types";
import { SEED } from "../data/support";

const LIVE: PolicyDraft = { rules: DEFAULT_RULES, approvals: DEFAULT_APPROVALS };
const STRICTNESS: Record<Decision, number> = { APPROVE: 0, REVIEW: 1, DENY: 2 };

function presetCalled(id: PolicyPreset["id"]): PolicyPreset {
  const preset = POLICY_PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error(`No preset ${id}`);
  return preset;
}

const [freeze, autonomy] = (["year-end-freeze", "more-autonomy"] as const).map(presetCalled);

/** Whether each decision that changes gets stricter (1) or looser (-1). */
const directions = (draft: PolicyDraft) =>
  new Set(simulate(SEED, draft).moves.map(({ from, to }) => Math.sign(STRICTNESS[to] - STRICTNESS[from])));

describe("the presets", () => {
  it("are a stricter one and a looser one, both ready to publish", () => {
    expect(POLICY_PRESETS.map(({ name }) => name)).toEqual(["Year-end freeze", "More autonomy"]);
    for (const { apply } of POLICY_PRESETS) {
      expect(validateDraft(apply(LIVE))).toEqual([]);
      expect(diffPolicies(LIVE, apply(LIVE)).length).toBeGreaterThan(0);
    }
  });

  it("only ever move decisions in their own direction", () => {
    expect([...directions(freeze.apply(LIVE))]).toEqual([1]);
    expect([...directions(autonomy.apply(LIVE))]).toEqual([-1]);
  });

  it("do what their descriptions say", () => {
    const { rules } = freeze.apply(LIVE);
    expect(freeze.description).toContain("over $10,000");
    expect(freeze.description).toContain("over $1,000");
    expect(rules.transactionLimit).toEqual({ enabled: true, reviewAboveCents: 1_000_00, denyAboveCents: 10_000_00 });
    expect(rules.approvedVendors).toEqual({ enabled: true, allowUnderCents: 0, action: "DENY" });
    expect(rules.monthlyBudget.denyOverPct).toBe(0);
    expect(rules.newVendor.thresholdCents).toBe(0);

    const looser = autonomy.apply(LIVE).rules;
    expect(autonomy.description).toContain("up to $10,000");
    expect(looser.transactionLimit.reviewAboveCents).toBe(10_000_00);
    const kept = [
      "blockedVendors", "blockedCategories", "agentScope", "monthlyBudget", "duplicateWindow", "splitPurchase",
    ] as const;
    for (const ruleId of kept) expect(looser[ruleId], ruleId).toBe(DEFAULT_RULES[ruleId]);
  });

  it("leave the draft they are given alone, and change nothing when applied twice", () => {
    const before = structuredClone(LIVE);
    for (const { apply } of POLICY_PRESETS) {
      const once = apply(LIVE);
      expect(apply(once)).toEqual(once);
    }
    expect(LIVE).toEqual(before);
  });

  it("never undo a setting that already goes further", () => {
    const withLimit = (transactionLimit: PolicyRules["transactionLimit"]): PolicyDraft =>
      ({ ...LIVE, rules: { ...DEFAULT_RULES, transactionLimit } });
    const strict = { enabled: true, reviewAboveCents: 200_00, denyAboveCents: 3_000_00 };
    expect(freeze.apply(withLimit(strict)).rules.transactionLimit).toEqual(strict);
    const loose = { enabled: true, reviewAboveCents: 40_000_00, denyAboveCents: 40_000_00 };
    expect(autonomy.apply(withLimit(loose)).rules.transactionLimit).toEqual(loose);
    expect(validateDraft(autonomy.apply(withLimit(strict)))).toEqual([]);
  });

  it("let nothing through that is denied today, not even with more autonomy", () => {
    const { matrix } = simulate(SEED, autonomy.apply(LIVE));
    expect(matrix.DENY.DENY.count).toBeGreaterThan(0);
    expect(matrix.DENY.APPROVE.count).toBe(0);
  });
});
