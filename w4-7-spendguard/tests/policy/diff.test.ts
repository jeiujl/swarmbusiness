import { describe, expect, it } from "vitest";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { diffPolicies } from "@/lib/policy/diff";
import { RULE_ORDER } from "@/lib/policy/rules";
import type { ApprovalSettings, PolicyDraft, RuleId } from "@/lib/types";
import { AGENTS, rulesWith } from "../engine/support";

const LIVE: PolicyDraft = { rules: DEFAULT_RULES, approvals: DEFAULT_APPROVALS };

const changed = (
  rules: Parameters<typeof rulesWith>[0] = {},
  approvals: Partial<ApprovalSettings> = {},
): PolicyDraft => ({
  rules: rulesWith(rules),
  approvals: { ...DEFAULT_APPROVALS, ...approvals },
});

/** The changes as "label: before > after", which is easier to read in a test. */
const lines = (after: PolicyDraft, agents = AGENTS) =>
  diffPolicies(LIVE, after, agents).map((change) => `${change.label}: ${change.before} > ${change.after}`);

describe("diffPolicies", () => {
  it("finds nothing in an untouched copy", () => {
    expect(diffPolicies(LIVE, structuredClone(LIVE))).toEqual([]);
  });

  it("says what changed in words, with the rule it belongs to", () => {
    expect(diffPolicies(LIVE, changed({ duplicateWindow: { days: 30 } }))).toEqual([
      { ruleId: "duplicateWindow", label: "Duplicate window", before: "14 days", after: "30 days" },
    ]);
  });

  it("writes money, percentages, hours and actions the way people read them", () => {
    expect(
      lines(
        changed({
          transactionLimit: { reviewAboveCents: 2_500_00 },
          priceDeviation: { maxIncreasePct: 10, action: "DENY" },
          splitPurchase: { windowHours: 1 },
          businessHours: { startHour: 0, endHour: 12, weekdaysOnly: false },
          confidenceFloor: { minimum: 85 },
          newVendor: { thresholdCents: 99_50 },
        }),
      ),
    ).toEqual([
      "First purchases allowed up to: $500 > $99.50",
      "Review purchases above: $5,000 > $2,500",
      "Price increase allowed: 25% > 10%",
      "Larger price increases: Review > Deny",
      "Split purchase window: 48 hours > 1 hour",
      "Working hours: 7 AM to 7 PM > midnight to noon",
      "Working days: Monday to Friday > Every day",
      "Lowest confidence approved without a person: 70% > 85%",
    ]);
  });

  it("names the rule that was turned off or on", () => {
    expect(lines(changed({ agentScope: { enabled: false } }))).toEqual(["Agent scope: On > Off"]);
  });

  it("lists blocked categories by name and ignores their order", () => {
    expect(lines(changed({ blockedCategories: { categories: ["crypto", "gift-cards"] } }))).toEqual([]);
    expect(lines(changed({ blockedCategories: { categories: ["gift-cards", "travel"] } }))).toEqual([
      "Blocked categories: Gift cards, Crypto and tokens > Travel, Gift cards",
    ]);
    expect(lines(changed({ blockedCategories: { categories: [] } }))).toEqual([
      "Blocked categories: Gift cards, Crypto and tokens > None",
    ]);
  });

  it("names the agent whose budget changed, also when a budget is added or removed", () => {
    const { procurement, ...others } = DEFAULT_RULES.monthlyBudget.budgetsCents;
    expect(
      lines(changed({ monthlyBudget: { budgetsCents: { ...others, procurement: procurement - 6_000_00 } } })),
    ).toEqual(["Budget for the Procurement Agent: $26,000 > $20,000"]);
    expect(lines(changed({ monthlyBudget: { budgetsCents: others } }))).toEqual([
      "Budget for the Procurement Agent: $26,000 > None",
    ]);
    expect(
      diffPolicies(
        LIVE,
        changed({ monthlyBudget: { budgetsCents: { ...others, procurement, "night-desk": 100_00 } } }),
      )[0],
    ).toMatchObject({
      label: "Budget for night-desk",
      before: "None",
      after: "$100",
    });
  });

  it("covers the second approver, which belongs to no rule", () => {
    expect(diffPolicies(LIVE, changed({}, { secondApproverAboveCents: null }))).toEqual([
      { ruleId: null, label: "Second approver needed above", before: "$10,000", after: "Off" },
    ]);
  });

  it("notices a change to any setting of any rule", () => {
    for (const ruleId of RULE_ORDER) {
      for (const [field, value] of Object.entries(DEFAULT_RULES[ruleId])) {
        const after = structuredClone(LIVE);
        Object.assign(after.rules[ruleId], { [field]: somethingElse(value) });
        const changes = diffPolicies(LIVE, after);
        expect(
          changes.map((change) => change.ruleId),
          `${ruleId}.${field}`,
        ).toEqual([ruleId satisfies RuleId]);
        expect(changes[0].before).not.toBe(changes[0].after);
      }
    }
  });
});

function somethingElse(value: unknown): unknown {
  if (typeof value === "boolean") return !value;
  if (typeof value === "number") return value + 1;
  if (typeof value === "string") return value === "REVIEW" ? "DENY" : "REVIEW";
  if (Array.isArray(value)) return value.slice(1);
  return { ...(value as Record<string, number>), procurement: 1_00 };
}
