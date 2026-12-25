import type { CheckEvidence, CheckStatus, RuleAction, RuleId } from "@/lib/types";

/** Put together only when someone will read it: the simulator scores thousands of checks and shows a few. */
export type Sentence = () => string;

/** A full sentence for the request detail, and a few words for a table row. */
export interface Words {
  finding: Sentence;
  headline: Sentence;
}

/** What one rule found. */
export interface Check {
  ruleId: RuleId;
  status: CheckStatus;
  risk: number;
  evidence: CheckEvidence | null;
  finding: Sentence;
}

/** A check that stops the purchase, and may have to say so in a table row. */
export type TriggeredCheck = Check & Words;

export function off(ruleId: RuleId): Check {
  return { ruleId, status: "off", risk: 0, evidence: null, finding: () => "This check is turned off." };
}

export function notApplicable(ruleId: RuleId, finding: Sentence): Check {
  return { ruleId, status: "na", risk: 0, evidence: null, finding };
}

export function pass(ruleId: RuleId, finding: Sentence, evidence: CheckEvidence | null = null): Check {
  return { ruleId, status: "pass", risk: 0, evidence, finding };
}

export function trigger(
  ruleId: RuleId,
  action: RuleAction,
  risk: number,
  words: Words,
  evidence: CheckEvidence | null = null,
): TriggeredCheck {
  return { ruleId, status: action === "DENY" ? "deny" : "review", risk, evidence, ...words };
}

/** Only `trigger` gives a check one of these two statuses, so a check that has one also has a headline. */
export const isTriggered = (check: Check): check is TriggeredCheck =>
  check.status === "review" || check.status === "deny";
