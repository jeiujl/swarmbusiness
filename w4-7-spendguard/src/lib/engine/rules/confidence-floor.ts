import type { PolicyRules } from "@/lib/types";
import { type Check, isTriggered, notApplicable, off, pass, trigger } from "../check";
import * as words from "../words/context";

const LOW_CONFIDENCE = 15;

/** The last check, and the only one that depends on the others: it catches what no rule objects to but little supports. */
export function confidenceFloor(confidence: number, others: Check[], rules: PolicyRules): Check {
  const rule = rules.confidenceFloor;
  if (!rule.enabled) return off("confidenceFloor");
  if (others.some(isTriggered)) return notApplicable("confidenceFloor", words.alreadyDecided(others));
  const evidence = { kind: "confidence", value: confidence, minimum: rule.minimum } as const;
  return confidence < rule.minimum
    ? trigger("confidenceFloor", "REVIEW", LOW_CONFIDENCE, words.lowConfidence(evidence), evidence)
    : pass("confidenceFloor", words.enoughConfidence(evidence), evidence);
}
