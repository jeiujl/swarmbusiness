import { CATEGORIES } from "@/lib/data/categories";
import { count, hourWords } from "@/lib/engine/words/phrases";
import { formatDollars, formatPercent } from "@/lib/money";
import type { ApprovalSettings, PolicyDraft, PolicyRules, RuleAction, RuleId } from "@/lib/types";

/** What a rule does with its current settings, in one or two sentences a person can check against a purchase. */
export function describeRule(ruleId: RuleId, { rules }: Pick<PolicyDraft, "rules">): string {
  return rules[ruleId].enabled ? WHEN_ON[ruleId](rules) : `This rule is off, so ${WHEN_OFF[ruleId]}.`;
}

/** The two-person rule, which is a setting for people and not one of the twelve checks. */
export function describeApprovals({ secondApproverAboveCents }: ApprovalSettings): string {
  return secondApproverAboveCents === null
    ? "One person can approve a purchase of any amount."
    : `A purchase over ${formatDollars(secondApproverAboveCents)} needs approval from two people.`;
}

/** What happens to a purchase that a rule stops. */
const outcome = (action: RuleAction): string => (action === "DENY" ? "is denied" : "goes to review");

const WHEN_ON: Record<RuleId, (rules: PolicyRules) => string> = {
  blockedVendors: () => "A purchase from a blocked vendor is always denied.",

  approvedVendors: ({ approvedVendors: { allowUnderCents, action } }) =>
    allowUnderCents === 0
      ? `Any purchase from a vendor that is not on the approved list ${outcome(action)}.`
      : `A purchase of ${formatDollars(allowUnderCents)} or more from a vendor that is not on the approved list `
        + `${outcome(action)}. If the vendor's name imitates an approved one, the amount does not matter.`,

  newVendor: ({ newVendor: { thresholdCents, action } }) =>
    thresholdCents === 0
      ? `The first purchase from any vendor ${outcome(action)}.`
      : `The first purchase from a vendor ${outcome(action)} if it is over ${formatDollars(thresholdCents)}.`,

  blockedCategories: ({ blockedCategories: { categories } }) => {
    const labels = CATEGORIES.filter(({ id }) => categories.includes(id)).map(({ label }) => label);
    if (labels.length === 0) return "No category is on the list yet, so this rule stops nothing.";
    const which = labels.length === 1 ? "this category" : "these categories";
    return `Purchases in ${which} are always denied: ${labels.join(", ")}.`;
  },

  agentScope: ({ agentScope: { action } }) =>
    `A purchase outside the categories an agent's owner allows ${outcome(action)}. A frozen agent is always denied.`,

  transactionLimit: ({ transactionLimit: { reviewAboveCents, denyAboveCents } }) =>
    reviewAboveCents === denyAboveCents
      ? `A purchase over ${formatDollars(denyAboveCents)} is denied. `
        + "An agent's owner can set a lower limit that sends it to review."
      : `A purchase over ${formatDollars(reviewAboveCents)} goes to review, `
        + `and one over ${formatDollars(denyAboveCents)} is denied. An agent's owner can set a lower limit for review.`,

  monthlyBudget: ({ monthlyBudget: { denyOverPct } }) =>
    denyOverPct === 0
      ? "A purchase that takes an agent past its monthly budget is denied."
      : "A purchase that takes an agent past its monthly budget goes to review. "
        + `One that passes it by more than ${formatPercent(denyOverPct, 2)} is denied.`,

  priceDeviation: ({ priceDeviation: { maxIncreasePct, action } }) => {
    const price = maxIncreasePct === 0 ? "Any price" : `A price more than ${formatPercent(maxIncreasePct, 2)}`;
    return `${price} above what was paid before ${outcome(action)}. `
      + "With fewer than three earlier purchases, it is compared with the vendor's usual prices.";
  },

  duplicateWindow: ({ duplicateWindow: { days, action } }) =>
    `Buying the same thing again within ${count(days, "day")} ${outcome(action)}, even from another vendor. `
    + "A renewal that is due does not count.",

  splitPurchase: ({ splitPurchase: { windowHours, action }, transactionLimit }) =>
    transactionLimit.enabled
      ? `An agent's purchases from one vendor, or of one item, count together for ${count(windowHours, "hour")}. `
        + `If each is within the review limit but together they pass it, the latest ${outcome(action)}.`
      : "This rule compares purchases with the transaction limit, which is off, so it stops nothing.",

  businessHours: ({ businessHours: { startHour, endHour, weekdaysOnly, aboveCents, action } }) => {
    const hours = `${hourWords(startHour)} to ${hourWords(endHour)}${weekdaysOnly ? ", Monday to Friday" : ""}`;
    return aboveCents === 0
      ? `Any purchase submitted outside working hours ${outcome(action)}. Working hours are ${hours}.`
      : `A purchase over ${formatDollars(aboveCents)} ${outcome(action)} if it is submitted outside working hours. `
        + `Working hours are ${hours}.`;
  },

  confidenceFloor: ({ confidenceFloor: { minimum } }) =>
    minimum === 0
      ? "At 0%, low confidence alone never sends a purchase to review."
      : `A purchase goes to review if confidence is below ${formatPercent(minimum, 2)}, even when no other rule objects.`,
};

const WHEN_OFF: Record<RuleId, string> = {
  blockedVendors: "a blocked vendor is treated like any vendor that is not on the approved list",
  approvedVendors: "agents may buy from vendors that are not on the approved list",
  newVendor: "the first purchase from a vendor is treated like any other",
  blockedCategories: "no category is blocked",
  agentScope: "agents may buy in any category. A frozen agent is still denied",
  transactionLimit: "no purchase is stopped for its amount alone",
  monthlyBudget: "no purchase is stopped for passing a budget",
  priceDeviation: "no purchase is stopped because its price went up",
  duplicateWindow: "the same thing can be bought again at any time",
  splitPurchase: "each purchase is compared with the limit by itself",
  businessHours: "the time of a purchase does not matter",
  confidenceFloor: "low confidence alone never sends a purchase to review",
};
