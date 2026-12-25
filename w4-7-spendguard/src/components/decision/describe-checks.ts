import { RULE_BY_ID } from "@/lib/policy/rules";
import type { RuleCheck } from "@/lib/types";

/** The policy strip in words: "3 checks asked for a person: Unlisted vendor, New vendor, Possible duplicate. 9 of 12 passed." */
export function describeChecks(checks: readonly RuleCheck[]): string {
  const deny = names(checks, "deny");
  const review = names(checks, "review");
  const idle = names(checks, "na").length;
  const off = names(checks, "off").length;
  const passed = checks.length - deny.length - review.length - idle - off;

  if (deny.length + review.length === 0) {
    if (passed === checks.length) return `All ${passed} checks passed.`;
    const parts = [`${count(passed)} passed`];
    if (idle > 0) parts.push(`${idle} did not apply`);
    if (off > 0) parts.push(`${off} ${off === 1 ? "is" : "are"} turned off`);
    return `${parts.join(", ")}.`;
  }
  const sentences = [];
  if (deny.length > 0) sentences.push(`${count(deny.length)} denied the purchase: ${deny.join(", ")}.`);
  if (review.length > 0) sentences.push(`${count(review.length)} asked for a person: ${review.join(", ")}.`);
  sentences.push(`${passed} of ${checks.length} passed.`);
  return sentences.join(" ");
}

function names(checks: readonly RuleCheck[], status: RuleCheck["status"]): string[] {
  return checks.filter((check) => check.status === status).map((check) => RULE_BY_ID[check.ruleId].chip);
}

function count(value: number): string {
  return `${value} ${value === 1 ? "check" : "checks"}`;
}
