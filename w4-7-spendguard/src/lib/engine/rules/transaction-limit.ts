import type { PolicyRules } from "@/lib/types";
import { type Check, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import { reviewLimit } from "../limit";
import * as words from "../words/money";

const OVER_LIMIT = 25;
const OVER_HARD_LIMIT = 90;

export function transactionLimit(facts: Facts, rules: PolicyRules): Check {
  const limit = reviewLimit(rules, facts.agent);
  if (!limit) return off("transactionLimit");
  const { denyAboveCents } = rules.transactionLimit;
  const evidence = { kind: "limit", reviewAboveCents: limit.cents, denyAboveCents, setBy: limit.setBy } as const;

  if (facts.usdCents > denyAboveCents) {
    return trigger("transactionLimit", "DENY", OVER_HARD_LIMIT, words.overHardLimit(facts, denyAboveCents), evidence);
  }
  return facts.usdCents > limit.cents
    ? trigger("transactionLimit", "REVIEW", OVER_LIMIT, words.overLimit(facts, limit), evidence)
    : pass("transactionLimit", words.withinLimit(facts, limit), evidence);
}
