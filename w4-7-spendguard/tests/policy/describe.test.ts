import { describe, expect, it } from "vitest";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { describeApprovals, describeRule } from "@/lib/policy/describe";
import { RULE_ORDER } from "@/lib/policy/rules";
import type { PolicyDraft, PolicyRules, RuleId } from "@/lib/types";

const LIVE: PolicyDraft = { rules: DEFAULT_RULES, approvals: DEFAULT_APPROVALS };

function withRule<Rule extends RuleId>(ruleId: Rule, change: Partial<PolicyRules[Rule]>): PolicyDraft {
  return { ...LIVE, rules: { ...DEFAULT_RULES, [ruleId]: { ...DEFAULT_RULES[ruleId], ...change } } };
}

describe("describeRule", () => {
  it("says what each rule does under the default policy", () => {
    expect(RULE_ORDER.map((ruleId) => describeRule(ruleId, LIVE))).toEqual([
      "A purchase from a blocked vendor is always denied.",
      "A purchase of $100 or more from a vendor that is not on the approved list goes to review. "
        + "If the vendor's name imitates an approved one, the amount does not matter.",
      "The first purchase from a vendor goes to review if it is over $500.",
      "Purchases in these categories are always denied: Gift cards, Crypto and tokens.",
      "A purchase outside the categories an agent's owner allows goes to review. A frozen agent is always denied.",
      "A purchase over $5,000 goes to review, and one over $25,000 is denied. "
        + "An agent's owner can set a lower limit for review.",
      "A purchase that takes an agent past its monthly budget goes to review. "
        + "One that passes it by more than 25% is denied.",
      "A price more than 25% above what was paid before goes to review. "
        + "With fewer than three earlier purchases, it is compared with the vendor's usual prices.",
      "Buying the same thing again within 14 days goes to review, even from another vendor. "
        + "A renewal that is due does not count.",
      "An agent's purchases from one vendor, or of one item, count together for 48 hours. "
        + "If each is within the review limit but together they pass it, the latest goes to review.",
      "A purchase over $250 goes to review if it is submitted outside working hours. "
        + "Working hours are 7 AM to 7 PM, Monday to Friday.",
      "A purchase goes to review if confidence is below 70%, even when no other rule objects.",
    ]);
  });

  it("follows the settings: amounts, days, hours and whether a rule reviews or denies", () => {
    expect(describeRule("approvedVendors", withRule("approvedVendors", { action: "DENY", allowUnderCents: 0 })))
      .toBe("Any purchase from a vendor that is not on the approved list is denied.");
    expect(describeRule("newVendor", withRule("newVendor", { thresholdCents: 0 })))
      .toBe("The first purchase from any vendor goes to review.");
    expect(describeRule("blockedCategories", withRule("blockedCategories", { categories: ["crypto"] })))
      .toBe("Purchases in this category are always denied: Crypto and tokens.");
    expect(describeRule("blockedCategories", withRule("blockedCategories", { categories: [] }))).toContain("stops nothing");
    const oneLimit = withRule("transactionLimit", { reviewAboveCents: 9_000_00, denyAboveCents: 9_000_00 });
    expect(describeRule("transactionLimit", oneLimit)).toMatch(/^A purchase over \$9,000 is denied\./);
    expect(describeRule("monthlyBudget", withRule("monthlyBudget", { denyOverPct: 0 })))
      .toBe("A purchase that takes an agent past its monthly budget is denied.");
    expect(describeRule("priceDeviation", withRule("priceDeviation", { maxIncreasePct: 0, action: "DENY" })))
      .toMatch(/^Any price above what was paid before is denied\./);
    expect(describeRule("duplicateWindow", withRule("duplicateWindow", { days: 1 })))
      .toContain("within 1 day goes to review");
    expect(describeRule("splitPurchase", withRule("splitPurchase", { windowHours: 24, action: "DENY" })))
      .toMatch(/24 hours.*is denied\.$/);
    const mornings = withRule("businessHours", { startHour: 0, endHour: 12, weekdaysOnly: false, aboveCents: 0 });
    expect(describeRule("businessHours", mornings))
      .toBe("Any purchase submitted outside working hours goes to review. Working hours are midnight to noon.");
    expect(describeRule("confidenceFloor", withRule("confidenceFloor", { minimum: 0 }))).toContain("At 0%");
  });

  it("says what a rule that is off no longer does", () => {
    for (const ruleId of RULE_ORDER) {
      expect(describeRule(ruleId, withRule(ruleId, { enabled: false }))).toMatch(/^This rule is off, so .+\.$/);
    }
    expect(describeRule("splitPurchase", withRule("transactionLimit", { enabled: false })))
      .toContain("the transaction limit, which is off");
  });

  it("is one or two short sentences, whatever the settings", () => {
    for (const ruleId of RULE_ORDER) {
      for (const draft of [LIVE, withRule(ruleId, { enabled: false })]) {
        const text = describeRule(ruleId, draft);
        expect(text.split(/\.(?: |$)/).filter(Boolean).length, text).toBeLessThanOrEqual(2);
        expect(text.length, text).toBeLessThanOrEqual(190);
        expect(text).not.toMatch(/[!→·—–]|undefined|NaN/);
      }
    }
  });
});

describe("describeApprovals", () => {
  it("says when a purchase needs two people", () => {
    expect(describeApprovals(DEFAULT_APPROVALS)).toBe("A purchase over $10,000 needs approval from two people.");
    expect(describeApprovals({ secondApproverAboveCents: null })).toBe("One person can approve a purchase of any amount.");
  });
});
