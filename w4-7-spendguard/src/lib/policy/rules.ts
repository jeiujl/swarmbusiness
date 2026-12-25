import type { RuleId } from "@/lib/types";

export type RuleGroup = "vendor" | "scope" | "money" | "pattern" | "context";

export interface RuleMeta {
  id: RuleId;
  /** Heading in the policy builder. */
  name: string;
  /** Short label for a chip when the rule triggers. */
  chip: string;
  group: RuleGroup;
  /** What the rule checks, for tooltips and the report. */
  checks: string;
}

/**
 * The fixed order of the twelve checks. The policy strip, the request detail,
 * the policy builder and the report all use it, so position always means the
 * same rule.
 */
export const RULES: readonly RuleMeta[] = [
  { id: "blockedVendors", name: "Blocked vendors", chip: "Blocked vendor", group: "vendor", checks: "Is the vendor on the blocked list?" },
  { id: "approvedVendors", name: "Approved vendor list", chip: "Unlisted vendor", group: "vendor", checks: "Is the vendor on the approved list?" },
  { id: "newVendor", name: "New vendor threshold", chip: "New vendor", group: "vendor", checks: "Has anyone here bought from this vendor before?" },
  { id: "blockedCategories", name: "Blocked categories", chip: "Blocked category", group: "scope", checks: "Is this a kind of purchase agents may never make?" },
  { id: "agentScope", name: "Agent scope", chip: "Outside scope", group: "scope", checks: "Is this agent allowed to buy this kind of thing?" },
  { id: "transactionLimit", name: "Transaction limit", chip: "Over limit", group: "money", checks: "Is the amount within the per-purchase limit?" },
  { id: "monthlyBudget", name: "Monthly agent budgets", chip: "Over budget", group: "money", checks: "Does the agent have budget left this month?" },
  { id: "priceDeviation", name: "Price change", chip: "Price jump", group: "money", checks: "Is the price in line with what was paid before?" },
  { id: "duplicateWindow", name: "Duplicate window", chip: "Possible duplicate", group: "pattern", checks: "Was the same thing bought recently?" },
  { id: "splitPurchase", name: "Split purchases", chip: "Split purchase", group: "pattern", checks: "Do several small purchases add up to one over the limit?" },
  { id: "businessHours", name: "Business hours", chip: "Off hours", group: "context", checks: "Was this submitted during working hours?" },
  { id: "confidenceFloor", name: "Confidence floor", chip: "Low confidence", group: "context", checks: "Is there enough evidence to approve without a person?" },
];

export const RULE_ORDER: readonly RuleId[] = RULES.map((rule) => rule.id);

export const RULE_BY_ID = Object.fromEntries(RULES.map((rule) => [rule.id, rule])) as Record<RuleId, RuleMeta>;
