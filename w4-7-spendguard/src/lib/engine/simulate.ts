import type {
  Cents, Decision, DecisionTotals, Policy, PolicyDraft, SimulationMove, SimulationResult, WorkspaceData,
} from "@/lib/types";
import { headlineOf } from "./explain";
import { judge, type Judgement } from "./judge";
import { recordedFacts } from "./recorded";

const perDecision = <Value>(make: () => Value): Record<Decision, Value> => ({
  APPROVE: make(),
  REVIEW: make(),
  DENY: make(),
});
const noTotals = (): DecisionTotals => ({ count: 0, usdCents: 0 });

/**
 * Scores every request twice, under the live policy and under the draft, against the same recorded history and today's
 * vendor list. Because the draft never sees its own earlier outcomes, each move has one explanation and a stricter rule
 * never lets more through.
 */
export function simulate(data: WorkspaceData, draft: PolicyDraft): SimulationResult {
  const draftPolicy: Policy = { ...data.policy, rules: draft.rules, approvals: draft.approvals };
  const live = perDecision(noTotals);
  const drafted = perDecision(noTotals);
  const matrix = perDecision(() => perDecision(noTotals));
  const moves: SimulationMove[] = [];

  for (const id of data.order) {
    const facts = recordedFacts(data, data.requests[id]);
    const now = judge(facts, data.policy);
    const next = judge(facts, draftPolicy);
    const counters = [live[now.decision], drafted[next.decision], matrix[now.decision][next.decision]];
    for (const totals of counters) add(totals, facts.usdCents);
    if (now.decision !== next.decision) moves.push(describeMove(now, next));
  }

  return {
    scored: data.order.length,
    live,
    draft: drafted,
    matrix,
    moves: moves.sort((a, b) => b.usdCents - a.usdCents),
    blockedChangeCents: drafted.DENY.usdCents - live.DENY.usdCents,
    delayedChangeCents: drafted.REVIEW.usdCents - live.REVIEW.usdCents,
  };
}

function add(totals: DecisionTotals, usdCents: Cents): void {
  totals.count += 1;
  totals.usdCents += usdCents;
}

function describeMove(now: Judgement, next: Judgement): SimulationMove {
  const before = now.triggered.map((check) => check.ruleId);
  const after = next.triggered.map((check) => check.ruleId);
  return {
    requestId: now.facts.request.id,
    from: now.decision,
    to: next.decision,
    usdCents: now.facts.usdCents,
    added: after.filter((ruleId) => !before.includes(ruleId)),
    removed: before.filter((ruleId) => !after.includes(ruleId)),
    headline: headlineOf(next),
  };
}
