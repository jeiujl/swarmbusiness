import type { ConfidenceLine, Decision, Policy, PolicyRules } from "@/lib/types";
import { type Check, isTriggered, type TriggeredCheck } from "./check";
import { confidenceLedger, foot } from "./confidence";
import type { Facts } from "./facts";
import { businessHours } from "./rules/business-hours";
import { confidenceFloor } from "./rules/confidence-floor";
import { duplicateWindow } from "./rules/duplicate-window";
import { monthlyBudget } from "./rules/monthly-budget";
import { newVendor } from "./rules/new-vendor";
import { priceDeviation } from "./rules/price-change";
import { agentScope, blockedCategories } from "./rules/scope";
import { splitPurchase } from "./rules/split-purchase";
import { transactionLimit } from "./rules/transaction-limit";
import { approvedVendors, blockedVendors } from "./rules/vendor-status";

const MOST_RISK = 100;

/** The first eleven checks, in RULE_ORDER. The twelfth, the confidence floor, needs their results. */
const CHECKS: readonly ((facts: Facts, rules: PolicyRules) => Check)[] = [
  blockedVendors,
  approvedVendors,
  newVendor,
  blockedCategories,
  agentScope,
  transactionLimit,
  monthlyBudget,
  priceDeviation,
  duplicateWindow,
  splitPurchase,
  businessHours,
];

/** A decision in numbers. `explain` puts it into words. */
export interface Judgement {
  facts: Facts;
  policy: Policy;
  /** All twelve, in RULE_ORDER. */
  checks: Check[];
  triggered: TriggeredCheck[];
  decision: Decision;
  risk: number;
  confidence: number;
  ledger: ConfidenceLine[];
}

export function judge(facts: Facts, policy: Policy): Judgement {
  const { rules } = policy;
  const evidence = CHECKS.map((check) => check(facts, rules));
  const ledger = confidenceLedger(facts, rules, evidence);
  const confidence = foot(ledger);
  const checks = [...evidence, confidenceFloor(confidence, evidence, rules)];
  const triggered = checks.filter(isTriggered);
  return {
    facts,
    policy,
    checks,
    triggered,
    decision: decide(triggered),
    risk: Math.min(MOST_RISK, triggered.reduce((total, check) => total + check.risk, 0)),
    confidence,
    ledger,
  };
}

function decide(triggered: TriggeredCheck[]): Decision {
  if (triggered.some((check) => check.status === "deny")) return "DENY";
  return triggered.length > 0 ? "REVIEW" : "APPROVE";
}
