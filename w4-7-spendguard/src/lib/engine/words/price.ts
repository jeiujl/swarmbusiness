import { formatMoney, formatPercent } from "@/lib/money";
import type { Vendor } from "@/lib/types";
import type { Sentence, Words } from "../check";
import type { Facts } from "../facts";
import type { PriceEvidence } from "../rules/price-change";
import { count } from "./phrases";

export const nothingToCompare = ({ earlierPrices: { length } }: Facts): Sentence => () =>
  length === 0
    ? "There is no earlier price for this item to compare with."
    : `There ${length === 1 ? "is" : "are"} only ${count(length, "earlier price")} for this item, not enough to compare with.`;

export const priceInLine = (facts: Facts, evidence: PriceEvidence, maxIncreasePct: number): Sentence => () => {
  const { basis, deviationPct, samples } = evidence;
  if (basis === "vendor-range" && deviationPct === 0) {
    return `The price is ${isOnePrice(facts.vendor) ? "" : "within "}${usualRange(facts)}.`;
  }
  if (basis === "history" && samples.every((sample) => sample.usdCents === facts.usdCents)) {
    return `The price is the same as the last ${count(samples.length, "time")}, ${formatMoney(facts.usdCents)}.`;
  }
  const usual = basis === "history" ? usualPrice(evidence) : usualRange(facts);
  if (Math.round(deviationPct) === 0) return `The price is in line with ${usual}.`;
  if (deviationPct < 0) return `The price is ${formatPercent(-deviationPct)} below ${usual}.`;
  const allowed = formatPercent(maxIncreasePct, 1);
  return `The price is ${percentAgainst(deviationPct, maxIncreasePct)} above ${usual}, and the policy allows ${allowed}.`;
};

export const priceJump = (facts: Facts, evidence: PriceEvidence, maxIncreasePct: number): Words => {
  const multiple = evidence.deviationPct / 100 + 1;
  const isDouble = multiple >= 2;
  const jump = () => (isDouble ? times(multiple) : `${percentOver(evidence.deviationPct, maxIncreasePct)} above`);
  return {
    finding: () => {
      if (evidence.basis === "history") return `The price is ${jump()} ${usualPrice(evidence)}.`;
      return `The price is ${jump()} ${isDouble ? topOfRange(facts) : usualRange(facts)}.`;
    },
    headline: () => `Price is ${jump()} the usual`,
  };
};

/** "38%", or "24.6%" when rounding would hide on which side of the allowance it is. */
const percentAgainst = (value: number, limit: number): string =>
  Math.round(value) === limit ? formatPercent(value, 1) : formatPercent(value);

/** The same for a price past the allowance: "just over 25%" when even a tenth of a percent would hide it. */
function percentOver(value: number, limit: number): string {
  if (value !== limit) return percentAgainst(value, limit);
  return limit === 0 ? "slightly" : `just over ${formatPercent(limit, 1)}`;
}

const usualPrice = ({ baselineCents, samples }: PriceEvidence): string =>
  `the usual ${formatMoney(baselineCents)}, going by the last ${count(samples.length, "purchase")}`;

const usualRange = ({ vendor }: Facts): string => `the usual ${range(vendor)} at ${vendor.name}`;

/** A multiple needs one figure to stand on: "2.4 times $900.00 to $1,100.00" would mean nothing. */
const topOfRange = ({ vendor }: Facts): string =>
  `${isOnePrice(vendor) ? "the usual price" : "the top of the usual range"} at ${vendor.name}, ${range(vendor)}`;

const isOnePrice = ({ typicalPrice: { lowCents, highCents } }: Vendor): boolean => lowCents === highCents;

/** "$900.00 to $1,100.00 per order", or "$250.00 per order" for a vendor with one price. */
const range = (vendor: Vendor): string => {
  const { lowCents, highCents, per } = vendor.typicalPrice;
  return `${formatMoney(lowCents)}${isOnePrice(vendor) ? "" : ` to ${formatMoney(highCents)}`} per ${per}`;
};

/** "2.4 times", "twice" */
const times = (multiple: number): string => {
  const rounded = Math.round(multiple * 10) / 10;
  return rounded === 2 ? "twice" : `${rounded} times`;
};
