import type { PolicyRules } from "@/lib/types";
import { type Check, notApplicable, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import * as words from "../words/vendor";
import { isDeniedAsBlocked, vendorEvidence } from "./vendor-status";

const FIRST_PURCHASE = 25;

export function newVendor(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.newVendor;
  if (!rule.enabled) return off("newVendor");
  if (isDeniedAsBlocked(facts, rules)) return notApplicable("newVendor", words.alreadyBlocked);

  const evidence = vendorEvidence(facts);
  if (facts.vendorPurchases.length > 0) return pass("newVendor", words.familiar(facts), evidence);
  return facts.usdCents > rule.thresholdCents
    ? trigger("newVendor", rule.action, FIRST_PURCHASE, words.firstPurchase(facts, rule), evidence)
    : pass("newVendor", words.smallFirstPurchase(facts, rule.thresholdCents), evidence);
}
