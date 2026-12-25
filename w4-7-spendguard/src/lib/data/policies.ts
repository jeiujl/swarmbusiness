import { DEFAULT_APPROVALS, DEFAULT_BUDGETS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { fromLocal } from "@/lib/time";
import type { Policy, PolicyDraft } from "@/lib/types";
import { reviewerName } from "./people";

/** When Marrowby switched its agents over to SpendGuard. */
export const OPENED_AT = fromLocal("2026-07-01 07:45");

/** Version 1: cautious on amounts, with only the checks that need no purchase history. */
export const FIRST_POLICY: Policy = {
  version: 1,
  publishedAt: OPENED_AT,
  publishedBy: reviewerName("marisol-vega"),
  note: "First version. A person sees everything above $2,500 while we learn how the agents buy.",
  rules: {
    ...DEFAULT_RULES,
    newVendor: { ...DEFAULT_RULES.newVendor, enabled: false },
    transactionLimit: { ...DEFAULT_RULES.transactionLimit, reviewAboveCents: 2_500_00 },
    monthlyBudget: {
      ...DEFAULT_RULES.monthlyBudget,
      budgetsCents: { ...DEFAULT_BUDGETS, "marketing-ops": 15_000_00, "fleet-ops": 12_000_00 },
    },
    priceDeviation: { ...DEFAULT_RULES.priceDeviation, enabled: false },
    duplicateWindow: { ...DEFAULT_RULES.duplicateWindow, days: 7 },
    splitPurchase: { ...DEFAULT_RULES.splitPurchase, enabled: false },
    businessHours: { ...DEFAULT_RULES.businessHours, enabled: false },
    confidenceFloor: { ...DEFAULT_RULES.confidenceFloor, enabled: false },
  },
  approvals: { secondApproverAboveCents: null },
};

/** Version 2: two months of purchases show where people are needed and where they are not. */
export const SECOND_DRAFT: PolicyDraft = {
  rules: {
    ...DEFAULT_RULES,
    splitPurchase: { ...DEFAULT_RULES.splitPurchase, enabled: false },
    businessHours: { ...DEFAULT_RULES.businessHours, enabled: false },
  },
  approvals: { secondApproverAboveCents: null },
};

/** Version 3: the policy that is live when the demo opens. */
export const THIRD_DRAFT: PolicyDraft = { rules: DEFAULT_RULES, approvals: DEFAULT_APPROVALS };
