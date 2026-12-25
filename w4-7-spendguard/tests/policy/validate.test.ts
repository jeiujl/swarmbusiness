import { describe, expect, it } from "vitest";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { validateDraft } from "@/lib/policy/validate";
import type { ApprovalSettings } from "@/lib/types";
import { rulesWith } from "../engine/support";

type Changes = Parameters<typeof rulesWith>[0];

const issues = (rules: Changes = {}, approvals: Partial<ApprovalSettings> = {}) =>
  validateDraft({ rules: rulesWith(rules), approvals: { ...DEFAULT_APPROVALS, ...approvals } });

describe("validateDraft", () => {
  it("accepts the default policy", () => {
    expect(validateDraft({ rules: DEFAULT_RULES, approvals: DEFAULT_APPROVALS })).toEqual([]);
  });

  it("names the rule, the field and what to enter", () => {
    expect(issues({ duplicateWindow: { days: 0 } })).toEqual([
      { ruleId: "duplicateWindow", field: "days", message: "Enter a whole number of days from 1 to 365." },
    ]);
  });

  it.each([
    ["approvedVendors", "allowUnderCents", 0, 10_000_000_00, {}],
    ["newVendor", "thresholdCents", 0, 10_000_000_00, {}],
    ["transactionLimit", "reviewAboveCents", 0, 10_000_000_00, { denyAboveCents: 10_000_000_00 }],
    ["transactionLimit", "denyAboveCents", 0, 10_000_000_00, { reviewAboveCents: 0 }],
    ["monthlyBudget", "denyOverPct", 0, 1_000, {}],
    ["priceDeviation", "maxIncreasePct", 0, 1_000, {}],
    ["duplicateWindow", "days", 1, 365, {}],
    ["splitPurchase", "windowHours", 1, 720, {}],
    ["businessHours", "startHour", 0, 23, { endHour: 24 }],
    ["businessHours", "endHour", 1, 24, { startHour: 0 }],
    ["businessHours", "aboveCents", 0, 10_000_000_00, {}],
    ["confidenceFloor", "minimum", 0, 100, {}],
  ] as const)("takes %s.%s from %d to %d and nothing beyond", (ruleId, field, lowest, highest, others) => {
    const issuesAt = (value: number) => issues({ [ruleId]: { ...others, [field]: value } });
    expect(issuesAt(lowest)).toEqual([]);
    expect(issuesAt(highest)).toEqual([]);
    for (const wrong of [lowest - 1, highest + 1, lowest + 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(issuesAt(wrong), `${ruleId}.${field} = ${wrong}`).toMatchObject([{ ruleId, field }]);
    }
  });

  it("explains limits that contradict each other", () => {
    expect(issues({ transactionLimit: { reviewAboveCents: 9_000_00, denyAboveCents: 8_000_00 } })).toEqual([
      {
        ruleId: "transactionLimit",
        field: "denyAboveCents",
        message: "The hard limit cannot be lower than the review limit.",
      },
    ]);
    expect(issues({ businessHours: { startHour: 9, endHour: 9 } })).toEqual([
      { ruleId: "businessHours", field: "endHour", message: "The working day has to end after it starts." },
    ]);
  });

  it("points at the agent whose budget is wrong", () => {
    const budgetsCents = { ...DEFAULT_RULES.monthlyBudget.budgetsCents, travel: -1 };
    expect(issues({ monthlyBudget: { budgetsCents } })).toMatchObject([
      { ruleId: "monthlyBudget", field: "budgetsCents.travel" },
    ]);
  });

  it("wants at least one blocked category while that rule is on", () => {
    expect(issues({ blockedCategories: { categories: [] } })).toMatchObject([
      { ruleId: "blockedCategories", field: "categories" },
    ]);
    expect(issues({ blockedCategories: { enabled: false, categories: [] } })).toEqual([]);
  });

  it("checks the second approver limit, and lets it be off", () => {
    expect(issues({}, { secondApproverAboveCents: null })).toEqual([]);
    expect(issues({}, { secondApproverAboveCents: 0 })).toEqual([]);
    expect(issues({}, { secondApproverAboveCents: -1 })).toMatchObject([
      { ruleId: null, field: "secondApproverAboveCents" },
    ]);
  });

  it("checks a rule that is off as well, because it can be turned on again", () => {
    expect(issues({ duplicateWindow: { enabled: false, days: 900 } })).toHaveLength(1);
  });

  it("reports every problem at once, in rule order", () => {
    const found = issues({
      confidenceFloor: { minimum: 101 },
      newVendor: { thresholdCents: -5 },
      splitPurchase: { windowHours: 0 },
    });
    expect(found.map((issue) => issue.ruleId)).toEqual(["newVendor", "splitPurchase", "confidenceFloor"]);
  });
});
