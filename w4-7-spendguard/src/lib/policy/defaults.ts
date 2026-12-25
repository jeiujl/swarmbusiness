import type { ApprovalSettings, PolicyRules } from "@/lib/types";

/** Monthly budgets in USD cents, by agent id. Budgets live in the policy, not on the agent. */
export const DEFAULT_BUDGETS: Record<string, number> = {
  procurement: 26_000_00,
  "marketing-ops": 18_000_00,
  "dev-infra": 24_000_00,
  "office-ops": 4_500_00,
  "support-ops": 6_500_00,
  recruiting: 5_500_00,
  travel: 9_000_00,
  research: 7_500_00,
  "fleet-ops": 14_000_00,
  learning: 3_000_00,
};

export const DEFAULT_RULES: PolicyRules = {
  blockedVendors: { enabled: true },
  approvedVendors: { enabled: true, allowUnderCents: 100_00, action: "REVIEW" },
  newVendor: { enabled: true, thresholdCents: 500_00, action: "REVIEW" },
  blockedCategories: { enabled: true, categories: ["gift-cards", "crypto"] },
  agentScope: { enabled: true, action: "REVIEW" },
  transactionLimit: { enabled: true, reviewAboveCents: 5_000_00, denyAboveCents: 25_000_00 },
  monthlyBudget: { enabled: true, budgetsCents: DEFAULT_BUDGETS, denyOverPct: 25 },
  priceDeviation: { enabled: true, maxIncreasePct: 25, action: "REVIEW" },
  duplicateWindow: { enabled: true, days: 14, action: "REVIEW" },
  splitPurchase: { enabled: true, windowHours: 48, action: "REVIEW" },
  businessHours: { enabled: true, startHour: 7, endHour: 19, weekdaysOnly: true, aboveCents: 250_00, action: "REVIEW" },
  confidenceFloor: { enabled: true, minimum: 70 },
};

export const DEFAULT_APPROVALS: ApprovalSettings = {
  secondApproverAboveCents: 10_000_00,
};
