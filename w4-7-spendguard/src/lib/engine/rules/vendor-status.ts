import type { CheckEvidence, PolicyRules } from "@/lib/types";
import { type Check, notApplicable, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import * as words from "../words/vendor";

const DENIED = 100;
const NOT_LISTED = 15;
const IMITATION = 40;

export function blockedVendors(facts: Facts, rules: PolicyRules): Check {
  if (!rules.blockedVendors.enabled) return off("blockedVendors");
  return facts.vendor.status === "blocked"
    ? trigger("blockedVendors", "DENY", DENIED, words.blocked(facts), vendorEvidence(facts))
    : pass("blockedVendors", words.notBlocked(facts), vendorEvidence(facts));
}

export function approvedVendors(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.approvedVendors;
  if (!rule.enabled) return off("approvedVendors");
  if (isDeniedAsBlocked(facts, rules)) return notApplicable("approvedVendors", words.alreadyBlocked);

  const evidence = vendorEvidence(facts);
  if (facts.vendor.status === "approved") return pass("approvedVendors", words.listed(facts), evidence);
  if (facts.imitated) {
    return trigger("approvedVendors", rule.action, IMITATION, words.imitation(facts, facts.imitated), evidence);
  }
  return facts.usdCents >= rule.allowUnderCents
    ? trigger("approvedVendors", rule.action, NOT_LISTED, words.notListed(facts, rule.allowUnderCents), evidence)
    : pass("approvedVendors", words.smallEnough(facts, rule.allowUnderCents), evidence);
}

/** Once a vendor is denied for being blocked, the other vendor checks have nothing to add. */
export function isDeniedAsBlocked(facts: Facts, rules: PolicyRules): boolean {
  return facts.vendor.status === "blocked" && rules.blockedVendors.enabled;
}

export function vendorEvidence(facts: Facts): Extract<CheckEvidence, { kind: "vendor" }> {
  return {
    kind: "vendor",
    status: facts.vendor.status,
    purchases: facts.vendorPurchases.length,
    firstPurchaseAt: facts.vendorPurchases[0]?.request.submittedAt ?? null,
    lookalikeOf: facts.imitated?.name ?? null,
  };
}
