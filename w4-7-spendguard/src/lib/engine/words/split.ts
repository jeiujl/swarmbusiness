import { formatDollars, formatMoney } from "@/lib/money";
import type { HistoryEntry } from "@/lib/types";
import type { Sentence, Words } from "../check";
import type { Facts } from "../facts";
import type { ReviewLimit } from "../limit";
import type { SplitEvidence } from "../rules/split-purchase";
import { limitWords } from "./money";
import { capitalize, count, theAgent, theLast } from "./phrases";

export const noLimit: Sentence = () => "There is no limit to split a purchase around, because the transaction limit is off.";

export const overOnItsOwn: Sentence = () => "This is over the limit on its own, so it is not a split.";

export const nothingRelated = ({ agent }: Facts, windowHours: number): Sentence => () =>
  `${capitalize(theAgent(agent))} placed no other sizable order like this in ${theLast(windowHours, "hour")}.`;

export const withinLimitTogether = (evidence: SplitEvidence, windowHours: number): Sentence => () =>
  `With ${count(evidence.pieces.length - 1, "related order")} from ${theLast(windowHours, "hour")}, ` +
  `this comes to ${formatMoney(evidence.totalCents)}, within the ${formatDollars(evidence.limitCents)} limit.`;

export const split = (facts: Facts, earlier: HistoryEntry[], evidence: SplitEvidence, limit: ReviewLimit): Words => ({
  finding: () =>
    `Together with ${count(earlier.length, "other order")} ${relation(facts, earlier)} ${within(evidence)}, ` +
    `this comes to ${formatMoney(evidence.totalCents)}, over ${limitWords(facts, limit)}.`,
  headline: () =>
    `${count(evidence.pieces.length, "order")} ${within(evidence)} add up to ${formatMoney(evidence.totalCents)}`,
});

function relation({ request, vendor }: Facts, earlier: HistoryEntry[]): string {
  if (earlier.every((entry) => entry.request.vendorId === request.vendorId)) return `from ${vendor.name}`;
  return earlier.every((entry) => entry.request.itemKey === request.itemKey) ? "for the same item" : "like it";
}

/** "in 5 hours", "within an hour" */
function within({ hoursSpan }: SplitEvidence): string {
  return hoursSpan < 1 ? "within an hour" : `in ${count(Math.round(hoursSpan), "hour")}`;
}
