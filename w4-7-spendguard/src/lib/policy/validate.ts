import { formatDollars } from "@/lib/money";
import type { PolicyDraft, RuleId } from "@/lib/types";

export interface PolicyIssue {
  /** Null for the second approver, which is not one of the twelve rules. */
  ruleId: RuleId | null;
  /** The setting's name in the rule. For a budget, "budgetsCents.<agent id>". */
  field: string;
  message: string;
}

const MOST_MONEY = 10_000_000_00;
const MONEY = { from: 0, to: MOST_MONEY, message: `Enter an amount from $0 to ${formatDollars(MOST_MONEY)}.` };
const PERCENT_OVER = { from: 0, to: 1_000, message: "Enter a whole percentage from 0 to 1,000." };

/** Everything that has to be fixed before a draft can be published, in rule order. Empty when it is ready. */
export function validateDraft({ rules, approvals }: PolicyDraft): PolicyIssue[] {
  const issues: PolicyIssue[] = [];
  const report = (ruleId: RuleId | null, field: string, message: string) => issues.push({ ruleId, field, message });
  /** Whether a whole number is within its range. Reports it when it is not. */
  const accept = (ruleId: RuleId | null, field: string, value: number, range: typeof MONEY): boolean => {
    const fits = Number.isInteger(value) && value >= range.from && value <= range.to;
    if (!fits) report(ruleId, field, range.message);
    return fits;
  };

  accept("approvedVendors", "allowUnderCents", rules.approvedVendors.allowUnderCents, MONEY);
  accept("newVendor", "thresholdCents", rules.newVendor.thresholdCents, MONEY);

  if (rules.blockedCategories.enabled && rules.blockedCategories.categories.length === 0) {
    report("blockedCategories", "categories", "Choose at least one category, or turn this rule off.");
  }

  const { reviewAboveCents, denyAboveCents } = rules.transactionLimit;
  const limitsFit = [
    accept("transactionLimit", "reviewAboveCents", reviewAboveCents, MONEY),
    accept("transactionLimit", "denyAboveCents", denyAboveCents, MONEY),
  ].every(Boolean);
  if (limitsFit && denyAboveCents < reviewAboveCents) {
    report("transactionLimit", "denyAboveCents", "The hard limit cannot be lower than the review limit.");
  }

  for (const [agentId, budgetCents] of Object.entries(rules.monthlyBudget.budgetsCents)) {
    accept("monthlyBudget", `budgetsCents.${agentId}`, budgetCents, MONEY);
  }
  accept("monthlyBudget", "denyOverPct", rules.monthlyBudget.denyOverPct, PERCENT_OVER);
  accept("priceDeviation", "maxIncreasePct", rules.priceDeviation.maxIncreasePct, PERCENT_OVER);
  accept("duplicateWindow", "days", rules.duplicateWindow.days, {
    from: 1,
    to: 365,
    message: "Enter a whole number of days from 1 to 365.",
  });
  accept("splitPurchase", "windowHours", rules.splitPurchase.windowHours, {
    from: 1,
    to: 720,
    message: "Enter a whole number of hours from 1 to 720.",
  });

  const { startHour, endHour, aboveCents } = rules.businessHours;
  const hoursFit = [
    accept("businessHours", "startHour", startHour, { from: 0, to: 23, message: "Choose an hour from midnight to 11 PM." }),
    accept("businessHours", "endHour", endHour, { from: 1, to: 24, message: "Choose an hour from 1 AM to midnight." }),
  ].every(Boolean);
  if (hoursFit && endHour <= startHour) report("businessHours", "endHour", "The working day has to end after it starts.");
  accept("businessHours", "aboveCents", aboveCents, MONEY);

  accept("confidenceFloor", "minimum", rules.confidenceFloor.minimum, {
    from: 0,
    to: 100,
    message: "Enter a whole percentage from 0 to 100.",
  });
  if (approvals.secondApproverAboveCents !== null) {
    accept(null, "secondApproverAboveCents", approvals.secondApproverAboveCents, MONEY);
  }
  return issues;
}
