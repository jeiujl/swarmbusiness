import type { Agent, Cents, PolicyRules } from "@/lib/types";

export interface ReviewLimit {
  cents: Cents;
  setBy: "company" | "owner";
}

/** The lower of the company's review limit and the one the agent's owner set. Null while the rule is off. */
export function reviewLimit(rules: PolicyRules, agent: Agent): ReviewLimit | null {
  const { enabled, reviewAboveCents } = rules.transactionLimit;
  if (!enabled) return null;
  const { ownerLimitCents } = agent;
  return ownerLimitCents !== null && ownerLimitCents < reviewAboveCents
    ? { cents: ownerLimitCents, setBy: "owner" }
    : { cents: reviewAboveCents, setBy: "company" };
}
