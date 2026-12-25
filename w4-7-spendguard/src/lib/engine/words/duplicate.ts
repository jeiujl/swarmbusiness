import { formatMoney } from "@/lib/money";
import type { HistoryEntry, Review } from "@/lib/types";
import { calendarDays } from "../calendar";
import type { Sentence, Words } from "../check";
import type { Facts } from "../facts";
import { isRenewal } from "../renewal";
import type { Match } from "../rules/duplicate-window";
import { day, shortName, span, theAgent, theLast } from "./phrases";

export const duplicate = (facts: Facts, match: Match): Words => ({
  finding: () => {
    if (match.denial) return resubmitted(facts, match, match.denial);
    const sentence = repeated(facts, match);
    // The agent's word alone does not make it a renewal, so the claim is set against what the history says.
    return facts.request.renewalOf === null ? sentence : `The agent calls this a renewal, but ${continued(sentence)}`;
  },
  headline: () => headline(facts, match),
});

export const noDuplicate = (facts: Facts, last: HistoryEntry | null, days: number): Sentence => () => {
  if (last && facts.request.billingCycle === "usage") {
    return `The last charge like this was on ${when(facts, last)}, which is normal for metered spending.`;
  }
  if (last && isRenewal(last, facts)) {
    const { billingCycle } = last.request;
    return `The last ${billingCycle} payment was on ${when(facts, last)}, so this is a renewal and not a duplicate.`;
  }
  return `Nothing in ${theLast(days, "day")} looks like the same purchase.`;
};

function repeated(facts: Facts, { entry, sameVendor, sameItem }: Match): string {
  const company = shortName(facts.company);
  const vendor = vendorOf(facts, entry);
  const amount = formatMoney(entry.usdCents);
  const date = when(facts, entry);
  if (entry.state === "waiting") {
    // In the past tense, because the earlier request may be decided by the time someone reads this.
    const requested = sameItem
      ? `The same item from ${vendor} was requested for ${amount}`
      : `Another ${amount} purchase from ${vendor}, for “${entry.request.item}”, was requested`;
    return `${requested} on ${date}, and was still waiting for review.`;
  }
  if (!sameItem) return `${company} paid ${vendor} the same amount, ${amount}, for “${entry.request.item}” on ${date}.`;
  return sameVendor
    ? `${company} already bought this item from ${vendor} for ${amount} on ${date}.`
    : `${vendor} sold ${company} the same item for ${amount} on ${date}.`;
}

function resubmitted(facts: Facts, { entry, sameVendor }: Match, denial: Review): string {
  const { agent, agents, vendor, request } = facts;
  const denied = `${denial.reviewer.name} denied the same item`;
  const date = day(denial.at, request.submittedAt);
  if (!sameVendor) {
    const earlier = vendorOf(facts, entry);
    return `${denied} from ${earlier} on ${date}, and ${theAgent(agent)} now wants to buy it from ${vendor.name}.`;
  }
  if (entry.request.agentId === agent.id) return `${denied} on ${date}, and ${theAgent(agent)} has submitted it again.`;
  const firstToAsk = theAgent(agents[entry.request.agentId]);
  return `${denied} for ${firstToAsk} on ${date}, and now ${theAgent(agent)} is asking for it.`;
}

function headline(facts: Facts, { entry, denial, daysApart, sameVendor, sameItem }: Match): string {
  if (denial) return `Resubmitted after ${denial.reviewer.name} denied it`;
  const isWaiting = entry.state === "waiting";
  const vendor = vendorOf(facts, entry);
  const ago = `${span(entry.request.submittedAt, facts.request.submittedAt, daysApart)} ago`;
  if (!sameItem) return `Same amount ${isWaiting ? "requested for" : "paid to"} ${vendor} ${ago}`;
  return `Same item ${isWaiting ? "requested" : "bought"}${sameVendor ? "" : ` from ${vendor}`} ${ago}`;
}

const vendorOf = ({ vendors }: Facts, entry: HistoryEntry): string => vendors[entry.request.vendorId].name;

/** Joins a sentence onto another: only its own words lose their capital, never a name. */
const continued = (sentence: string): string => sentence.replace(/^(The|Another)\b/, (word) => word.toLowerCase());

/** "Dec 14, 3 days earlier" */
function when({ request, company }: Facts, entry: HistoryEntry): string {
  const at = entry.request.submittedAt;
  const apart = span(at, request.submittedAt, calendarDays(at, request.submittedAt, company.timeZone));
  return `${day(at, request.submittedAt)}, ${apart} earlier`;
}
