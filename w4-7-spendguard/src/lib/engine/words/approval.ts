import { formatPercent } from "@/lib/money";
import type { RuleId } from "@/lib/types";
import type { Check } from "../check";
import type { Facts } from "../facts";
import { isRenewal, lastPaid } from "../renewal";
import type { PriceEvidence } from "../rules/price-change";

const MOST_REASONS = 3;

/** What makes an approval easy, the most persuasive first. */
const PERSUASIVE: readonly RuleId[] = [
  "priceDeviation", "approvedVendors", "newVendor", "monthlyBudget", "transactionLimit", "duplicateWindow",
  "agentScope", "splitPurchase", "businessHours", "blockedVendors", "blockedCategories", "confidenceFloor",
];

/** The two or three facts that made it easy. */
export function approvalReasons(checks: Check[]): string[] {
  const passed = checks.filter((check) => check.status === "pass");
  if (passed.length === 0) return ["No check that could object is turned on."];
  return passed
    .sort((a, b) => PERSUASIVE.indexOf(a.ruleId) - PERSUASIVE.indexOf(b.ruleId))
    .slice(0, MOST_REASONS)
    .map((check) => check.finding());
}

export function approvalHeadline(facts: Facts, checks: Check[]): string {
  const checkOf = (ruleId: RuleId) => checks.find((check) => check.ruleId === ruleId);
  const { status } = facts.vendor;
  if (status === "blocked") return "Blocked vendor, but that check is turned off";

  const price = checkOf("priceDeviation")?.evidence;
  const change = price?.kind === "price" && price.basis === "history" ? priceWords(price) : null;
  const last = lastPaid(facts);
  if (last && isRenewal(last, facts)) {
    if (change) return `Renewal ${change}`;
    return last.usdCents === facts.usdCents ? "Renewal at the same price as last time" : "Renewal of an existing plan";
  }

  const verdict = checkOf("transactionLimit")?.status === "pass" ? "within limits" : "no rule objects";
  if (status === "unknown") {
    const isSmall = checkOf("approvedVendors")?.status === "pass";
    return isSmall ? "Small purchase from an unlisted vendor" : `Unlisted vendor, ${verdict}`;
  }
  if (facts.vendorPurchases.length === 0) return "First purchase from an approved vendor";
  return change ? `Repeat purchase ${change}` : `Approved vendor, ${verdict}`;
}

/** "at the usual price", "at 8% above the usual price" */
function priceWords({ deviationPct }: PriceEvidence): string {
  const percent = Math.round(deviationPct);
  if (percent === 0) return "at the usual price";
  return `at ${formatPercent(Math.abs(percent))} ${percent > 0 ? "above" : "below"} the usual price`;
}
