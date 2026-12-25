import type { Cents, HistoryEntry, PolicyRules } from "@/lib/types";
import { type Check, notApplicable, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import * as words from "../words/money";

const OVER_BUDGET = 30;
const OVER_HARD_STOP = 80;

export function monthlyBudget(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.monthlyBudget;
  if (!rule.enabled) return off("monthlyBudget");
  const budgetCents: Cents | undefined = rule.budgetsCents[facts.agent.id];
  if (budgetCents === undefined) return notApplicable("monthlyBudget", words.noBudget(facts));

  const committedCents = spend(facts.history.sameMonth, "purchased");
  const evidence = {
    kind: "budget",
    monthKey: facts.submitted.monthKey,
    budgetCents,
    committedCents,
    waitingCents: spend(facts.history.sameMonth, "waiting"),
    projectedCents: committedCents + facts.usdCents,
  } as const;

  // Compared as whole numbers, so a hard stop at exactly 125% never depends on rounding.
  if (evidence.projectedCents * 100 > budgetCents * (100 + rule.denyOverPct)) {
    return trigger("monthlyBudget", "DENY", OVER_HARD_STOP, words.overHardStop(facts, evidence, rule.denyOverPct), evidence);
  }
  return evidence.projectedCents > budgetCents
    ? trigger("monthlyBudget", "REVIEW", OVER_BUDGET, words.overBudget(facts, evidence), evidence)
    : pass("monthlyBudget", words.withinBudget(facts, evidence), evidence);
}

function spend(entries: HistoryEntry[], state: HistoryEntry["state"]): Cents {
  return entries.reduce((total, entry) => (entry.state === state ? total + entry.usdCents : total), 0);
}
