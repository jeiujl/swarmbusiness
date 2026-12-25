import type { PolicyDraft } from "@/lib/types";

/** A ready-made set of changes for the policy builder and its simulator. */
export interface PolicyPreset {
  id: "year-end-freeze" | "more-autonomy";
  name: string;
  /** Everything it changes, for a person choosing one. */
  description: string;
  /** Returns the changed draft. The stricter preset never loosens a setting, and the looser one never tightens one. */
  apply: (draft: PolicyDraft) => PolicyDraft;
}

export const POLICY_PRESETS: readonly PolicyPreset[] = [
  {
    id: "year-end-freeze",
    name: "Year-end freeze",
    description:
      "Unlisted vendors, purchases over $10,000 and anything past a budget are denied. "
      + "A person sees every first purchase and everything over $1,000.",
    apply: ({ rules, approvals }) => ({
      rules: {
        ...rules,
        approvedVendors: { enabled: true, allowUnderCents: 0, action: "DENY" },
        newVendor: { ...rules.newVendor, enabled: true, thresholdCents: 0 },
        transactionLimit: {
          enabled: true,
          reviewAboveCents: Math.min(rules.transactionLimit.reviewAboveCents, 1_000_00),
          denyAboveCents: Math.min(rules.transactionLimit.denyAboveCents, 10_000_00),
        },
        monthlyBudget: { ...rules.monthlyBudget, enabled: true, denyOverPct: 0 },
      },
      approvals,
    }),
  },
  {
    id: "more-autonomy",
    name: "More autonomy",
    description:
      "Agents buy alone up to $10,000. First purchases, unlisted vendors, price increases, late orders and low "
      + "confidence get more room. Budgets, duplicates and blocked vendors still stop a purchase.",
    apply: ({ rules, approvals }) => {
      const reviewAboveCents = Math.max(rules.transactionLimit.reviewAboveCents, 10_000_00);
      return {
        rules: {
          ...rules,
          approvedVendors: {
            ...rules.approvedVendors,
            allowUnderCents: Math.max(rules.approvedVendors.allowUnderCents, 250_00),
          },
          newVendor: { ...rules.newVendor, thresholdCents: Math.max(rules.newVendor.thresholdCents, 1_500_00) },
          transactionLimit: {
            ...rules.transactionLimit,
            reviewAboveCents,
            denyAboveCents: Math.max(rules.transactionLimit.denyAboveCents, reviewAboveCents),
          },
          priceDeviation: { ...rules.priceDeviation, maxIncreasePct: Math.max(rules.priceDeviation.maxIncreasePct, 40) },
          businessHours: { ...rules.businessHours, aboveCents: Math.max(rules.businessHours.aboveCents, 1_000_00) },
          confidenceFloor: { ...rules.confidenceFloor, minimum: Math.min(rules.confidenceFloor.minimum, 60) },
        },
        approvals,
      };
    },
  },
];
