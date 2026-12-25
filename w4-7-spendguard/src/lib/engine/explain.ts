import type { Evaluation, HistoryEntry, Iso, SimilarPurchase } from "@/lib/types";
import { calendarDays } from "./calendar";
import type { TriggeredCheck } from "./check";
import type { Facts } from "./facts";
import { isLive } from "./history";
import type { Judgement } from "./judge";
import { approvalHeadline, approvalReasons } from "./words/approval";

const MOST_SIMILAR = 6;

/**
 * On equal risk, the finding a reviewer could not read off the table row comes first: a price jump says more than
 * "over the limit" next to an amount that is plainly over it.
 */
const TELLING_FIRST = [
  "blockedVendors", "blockedCategories", "agentScope", "splitPurchase", "duplicateWindow", "priceDeviation", "monthlyBudget",
  "newVendor", "transactionLimit", "approvedVendors", "businessHours", "confidenceFloor",
] as const;

/** Puts a judgement into words, ready to record. */
export function explain(judgement: Judgement, evaluatedAt: Iso, provider: string): Evaluation {
  const { facts, checks, triggered, decision } = judgement;
  const ranked = mostImportantFirst(triggered);
  return {
    requestId: facts.request.id,
    decision,
    confidence: judgement.confidence,
    risk: judgement.risk,
    usdCents: facts.usdCents,
    checks: checks.map(({ ruleId, status, finding, risk, evidence }) => ({
      ruleId,
      status,
      finding: finding(),
      risk,
      evidence,
    })),
    triggered: triggered.map((check) => check.ruleId),
    headline: headlineOf(judgement),
    reasons: decision === "APPROVE" ? approvalReasons(checks) : ranked.map((check) => check.finding()),
    confidenceLedger: judgement.ledger,
    similar: findSimilar(facts),
    policyVersion: judgement.policy.version,
    evaluatedAt,
    provider,
  };
}

export function headlineOf({ facts, checks, triggered }: Judgement): string {
  const [first] = mostImportantFirst(triggered);
  return first ? first.headline() : approvalHeadline(facts, checks);
}

function mostImportantFirst(triggered: TriggeredCheck[]): TriggeredCheck[] {
  const rank = (check: TriggeredCheck) => (check.status === "deny" ? 0 : 1);
  return [...triggered].sort(
    (a, b) => rank(a) - rank(b) || b.risk - a.risk || TELLING_FIRST.indexOf(a.ruleId) - TELLING_FIRST.indexOf(b.ruleId),
  );
}

/** Related purchases for a reviewer to compare with: the same item first, the most recent first within each kind. */
function findSimilar({ request, company, history }: Facts): SimilarPurchase[] {
  const isSameVendor = (entry: HistoryEntry) => entry.request.vendorId === request.vendorId;
  const kinds: [SimilarPurchase["relation"], HistoryEntry[]][] = [
    ["same-item-same-vendor", history.sameItem.filter(isSameVendor)],
    ["same-item-other-vendor", history.sameItem.filter((entry) => !isSameVendor(entry))],
    ["same-vendor", history.sameVendor.filter((entry) => entry.request.itemKey !== request.itemKey)],
  ];
  return kinds
    .flatMap(([relation, entries]) => entries.filter(isLive).reverse().map((entry) => ({ relation, entry })))
    .slice(0, MOST_SIMILAR)
    .map(({ relation, entry }) => ({
      requestId: entry.request.id,
      relation,
      daysApart: calendarDays(entry.request.submittedAt, request.submittedAt, company.timeZone),
    }));
}
