import { formatDollars, formatMoney, formatPercent } from "@/lib/money";
import { formatMonthKey } from "@/lib/time";
import type { Agent, Cents, CheckEvidence } from "@/lib/types";
import type { Sentence, Words } from "../check";
import type { Facts } from "../facts";
import type { ReviewLimit } from "../limit";
import { capitalize, price, theAgent } from "./phrases";

type Budget = Extract<CheckEvidence, { kind: "budget" }>;

export const withinLimit = (facts: Facts, limit: ReviewLimit): Sentence => () =>
  `At ${price(facts)}, this is within ${limitWords(facts, limit)}.`;

export const overLimit = (facts: Facts, limit: ReviewLimit): Words => ({
  finding: () => `At ${price(facts)}, this is over ${limitWords(facts, limit)}.`,
  headline: () =>
    limit.setBy === "owner"
      ? `Over ${facts.agent.owner.name}'s ${formatDollars(limit.cents)} limit`
      : `Over the ${formatDollars(limit.cents)} limit`,
});

export const overHardLimit = (facts: Facts, denyAboveCents: Cents): Words => ({
  finding: () => `At ${price(facts)}, this is over the ${formatDollars(denyAboveCents)} hard limit for any agent.`,
  headline: () => `Over the ${formatDollars(denyAboveCents)} hard limit`,
});

/** "the $5,000 limit for a single purchase", "the $2,500 limit Samir Haddad set for the Travel Desk Agent" */
export function limitWords({ agent }: Facts, limit: ReviewLimit): string {
  return limit.setBy === "owner"
    ? `the ${formatDollars(limit.cents)} limit ${agent.owner.name} set for ${theAgent(agent)}`
    : `the ${formatDollars(limit.cents)} limit for a single purchase`;
}

export const noBudget = ({ agent }: Facts): Sentence => () => `No monthly budget is set for ${theAgent(agent)}.`;

export const withinBudget = ({ agent }: Facts, budget: Budget): Sentence => () => {
  const left = budget.budgetCents - budget.projectedCents;
  const whole = `${formatDollars(budget.budgetCents)} ${monthOf(budget)} budget`;
  return left === 0
    ? `This would use up the rest of ${theAgent(agent)}'s ${whole}.`
    : `${capitalize(theAgent(agent))} would still have ${formatMoney(left)} of its ${whole}.`;
};

export const overBudget = ({ agent }: Facts, budget: Budget): Words => ({
  finding: () => `${overrun(agent, budget)}.`,
  headline: () => overHeadline(budget),
});

export const overHardStop = ({ agent }: Facts, budget: Budget, denyOverPct: number): Words => ({
  finding: () => {
    const stop = denyOverPct > 0 ? `, past the ${formatPercent(denyOverPct, 1)} overrun the policy allows` : "";
    return `${overrun(agent, budget)}${stop}.`;
  },
  // A policy that allows no overrun denies a purchase that is one dollar over, and that is not far.
  headline: () =>
    overBy(budget) * 10 >= budget.budgetCents
      ? `Far over the ${monthOf(budget)} budget, by ${formatMoney(overBy(budget))}`
      : overHeadline(budget),
});

const overHeadline = (budget: Budget): string => `Over the ${monthOf(budget)} budget by ${formatMoney(overBy(budget))}`;

const overBy = (budget: Budget): Cents => budget.projectedCents - budget.budgetCents;

/** "This would bring the Recruiting Agent to $5,686.77 for December, $186.77 over its $5,500 budget" */
const overrun = (agent: Agent, budget: Budget): string =>
  `This would bring ${theAgent(agent)} to ${formatMoney(budget.projectedCents)} for ${monthOf(budget)}, ` +
  `${formatMoney(overBy(budget))} over its ${formatDollars(budget.budgetCents)} budget`;

/** "December" */
const monthOf = (budget: Budget): string => formatMonthKey(budget.monthKey, false);
