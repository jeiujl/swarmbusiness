import type { CheckEvidence, ConfidenceLine, PolicyRules, RuleId } from "@/lib/types";
import { type Check, isTriggered } from "./check";
import type { Facts } from "./facts";
import { reviewLimit } from "./limit";
import { hasComparableRange, hasDoubled } from "./rules/price-change";
import { count } from "./words/phrases";

const FULL = 100;
const FEWEST_WORDS = 5;

/** What the lines leave of 100. The deductions add up to at most 93, so confidence never falls below 7. */
export const foot = (ledger: ConfidenceLine[]): number => ledger.reduce((total, line) => total + line.points, FULL);

/**
 * How well the evidence supports deciding without a person, as a list of deductions from 100.
 * A denial answers only for the check that denies: a blocked vendor is blocked however thin the rest of the case is.
 */
export function confidenceLedger(facts: Facts, rules: PolicyRules, checks: Check[]): ConfidenceLine[] {
  const deductions = findDeductions(facts, rules, checks);
  const denying = checks.filter((check) => check.status === "deny");
  if (denying.length === 0) return neverCertain(deductions);
  return denying
    .map((check) => neverCertain(deductions.filter((line) => line.ruleId === check.ruleId)))
    .reduce((best, next) => (foot(next) > foot(best) ? next : best));
}

/** Nothing is ever recorded as 100% certain. */
function neverCertain(deductions: ConfidenceLine[]): ConfidenceLine[] {
  if (deductions.length > 0) return deductions;
  return [{ id: "never-certain", ruleId: null, label: "Room for what the rules cannot see", points: -1 }];
}

function findDeductions(facts: Facts, rules: PolicyRules, checks: Check[]): ConfidenceLine[] {
  const { request, vendor, usdCents, vendorPurchases, earlierPrices } = facts;
  const lines: ConfidenceLine[] = [];
  const deduct = (points: number, id: string, ruleId: RuleId | null, label: string) => {
    lines.push({ id, ruleId, label, points: -points });
  };
  /** The evidence of a check that triggered, or null. */
  const triggered = <Kind extends CheckEvidence["kind"]>(ruleId: RuleId, kind: Kind) => {
    const evidence = checks.find((check) => check.ruleId === ruleId && isTriggered(check))?.evidence;
    return evidence?.kind === kind ? (evidence as Extract<CheckEvidence, { kind: Kind }>) : null;
  };

  // The vendor
  if (vendor.status !== "approved") deduct(12, "unlisted-vendor", "approvedVendors", "Vendor is not on the approved list");
  if (facts.imitated) deduct(8, "imitation", "approvedVendors", "Name imitates an approved vendor");
  const isKnown = vendorPurchases.length > 0;
  if (!isKnown) deduct(16, "first-purchase", "newVendor", "First purchase from this vendor");
  else if (!vendorPurchases.some((entry) => entry.request.agentId === request.agentId)) {
    deduct(4, "new-to-agent", "newVendor", "This agent has not used this vendor");
  }

  // The price
  if (isKnown && earlierPrices.length === 0 && !hasComparableRange(facts)) {
    deduct(8, "no-price-history", "priceDeviation", "No earlier price for this item");
  } else if (isKnown && (earlierPrices.length === 1 || earlierPrices.length === 2)) {
    deduct(5, "thin-price-history", "priceDeviation", `Only ${count(earlierPrices.length, "earlier price")} for this item`);
  }
  const jump = triggered("priceDeviation", "price");
  if (jump) deduct(hasDoubled(jump, usdCents) ? 14 : 8, "price-out-of-line", "priceDeviation", "Price is out of line");

  // The pattern: what could make a suspicious one innocent
  const repeat = triggered("duplicateWindow", "duplicate")?.matches[0];
  if (repeat) {
    const secondOrder = repeat.usdCents === usdCents ? 6 : 9;
    if (repeat.state === "denied") {
      deduct(repeat.sameVendor ? secondOrder : 10, "corrected-request", "duplicateWindow", "May be a corrected request");
    } else if (repeat.sameVendor) {
      deduct(secondOrder, "second-order", "duplicateWindow", "May be a deliberate second order");
    } else {
      deduct(10, "bought-elsewhere", "duplicateWindow", "Same item just bought from another vendor");
    }
  }
  const split = triggered("splitPurchase", "split");
  if (split) deduct(split.pieces.length === 2 ? 9 : 5, "unrelated-pieces", "splitPurchase", "Pieces may be unrelated");

  // The circumstances
  if (triggered("businessHours", "hours")) deduct(5, "off-hours", "businessHours", "Submitted outside working hours");
  const limit = reviewLimit(rules, facts.agent);
  if (limit && usdCents <= limit.cents && usdCents * 100 >= limit.cents * 97) {
    deduct(7, "just-under-limit", "transactionLimit", "Just under the limit");
  }
  const budget = checks.find((check) => check.ruleId === "monthlyBudget")?.evidence;
  if (budget?.kind === "budget" && isNearlySpent(budget.budgetCents - budget.projectedCents, budget.budgetCents)) {
    deduct(4, "little-budget-left", "monthlyBudget", "Little budget left");
  }
  if (request.justification.split(/\s+/).filter(Boolean).length < FEWEST_WORDS) {
    deduct(6, "thin-justification", null, "Thin justification");
  }
  if (request.currency !== "USD") deduct(2, "converted", null, "Converted from another currency");
  return lines;
}

/** Under a tenth would remain. Past the budget it is no longer a doubt but a fact, and the budget check reports it. */
const isNearlySpent = (leftCents: number, budgetCents: number): boolean => leftCents >= 0 && leftCents * 10 < budgetCents;
