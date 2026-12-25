import { RULE_ORDER } from "@/lib/policy/rules";
import type { Cents, RuleId, WorkspaceData } from "@/lib/types";
import { memoized } from "./memo";
import { filterRows, type LedgerFilter } from "./rows";

/** How often a rule stopped a purchase, for a person to look at or outright. */
export interface RuleHit {
  ruleId: RuleId;
  /** Requests this rule triggered on. One request can trigger several rules, so these do not add up to a total. */
  count: number;
  usdCents: Cents;
  reviews: number;
  denials: number;
}

/** Rules that triggered at least once, most often first, then in the fixed rule order. */
export const ruleHits = memoized((data: WorkspaceData, filter: LedgerFilter = {}): readonly RuleHit[] => {
  const hits = new Map<RuleId, RuleHit>();
  for (const row of filterRows(data, filter)) {
    for (const check of row.evaluation.checks) {
      if (check.status !== "review" && check.status !== "deny") continue;
      const hit = hits.get(check.ruleId) ?? { ruleId: check.ruleId, count: 0, usdCents: 0, reviews: 0, denials: 0 };
      hit.count += 1;
      hit.usdCents += row.usdCents;
      if (check.status === "review") hit.reviews += 1;
      else hit.denials += 1;
      hits.set(check.ruleId, hit);
    }
  }
  return RULE_ORDER.flatMap((ruleId) => hits.get(ruleId) ?? []).sort((a, b) => b.count - a.count);
});
