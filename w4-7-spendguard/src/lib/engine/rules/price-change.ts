import type { Cents, CheckEvidence, PolicyRules } from "@/lib/types";
import { type Check, notApplicable, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import { percentChange } from "../percent";
import * as words from "../words/price";

const PRICE_UP = 25;
const PRICE_DOUBLED = 40;

/** With fewer earlier prices than this, a median says little and the vendor's usual range is the better guide. */
const ENOUGH_SAMPLES = 3;

export type PriceEvidence = Extract<CheckEvidence, { kind: "price" }>;

export function priceDeviation(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.priceDeviation;
  if (!rule.enabled) return off("priceDeviation");
  const baseline = findBaseline(facts);
  if (!baseline) return notApplicable("priceDeviation", words.nothingToCompare(facts));

  const { usdCents } = facts;
  const evidence: PriceEvidence = {
    kind: "price",
    ...baseline,
    deviationPct: percentChange(baseline.baselineCents, usdCents),
    samples: facts.earlierPrices.map((entry) => ({
      requestId: entry.request.id,
      at: entry.request.submittedAt,
      usdCents: entry.usdCents,
    })),
  };
  if (usdCents * 100 <= baseline.baselineCents * (100 + rule.maxIncreasePct)) {
    return pass("priceDeviation", words.priceInLine(facts, evidence, rule.maxIncreasePct), evidence);
  }
  const risk = hasDoubled(evidence, usdCents) ? PRICE_DOUBLED : PRICE_UP;
  return trigger("priceDeviation", rule.action, risk, words.priceJump(facts, evidence, rule.maxIncreasePct), evidence);
}

export const hasDoubled = (evidence: PriceEvidence, usdCents: Cents): boolean => usdCents >= evidence.baselineCents * 2;

/** Whether the vendor's usual range describes the same kind of charge. */
export function hasComparableRange({ vendor, request }: Facts): boolean {
  return vendor.typicalPrice.cycle === request.billingCycle && vendor.typicalPrice.highCents > 0;
}

function findBaseline(facts: Facts): Pick<PriceEvidence, "basis" | "baselineCents"> | null {
  if (facts.earlierPrices.length >= ENOUGH_SAMPLES) {
    return { basis: "history", baselineCents: median(facts.earlierPrices.map((entry) => entry.usdCents)) };
  }
  if (!hasComparableRange(facts)) return null;
  const { lowCents, highCents } = facts.vendor.typicalPrice;
  // The nearest edge of the range, or the price itself when it is already inside.
  return { basis: "vendor-range", baselineCents: Math.min(Math.max(facts.usdCents, lowCents), highCents) };
}

function median(values: Cents[]): Cents {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}
