import { daysInMonth, localParts } from "@/lib/time";
import type { Cents, WorkspaceData } from "@/lib/types";
import { memoized } from "./memo";
import { currentDayKey, currentMonthKey, filterRows, isCommitted, type LedgerFilter } from "./rows";
import { statement } from "./statement";

/** One agent's month against its budget. */
export interface AgentMonth {
  agentId: string;
  monthKey: string;
  /** The budget in force at the end of that month, or now for the current month. Zero when none is set. */
  budgetCents: Cents;
  committedCents: Cents;
  /** Budget minus committed. Negative when the agent is over. */
  remainingCents: Cents;
  /** Committed as a percent of the budget. Over 100 when the agent is over. */
  usedPct: number;
  waitingCents: Cents;
  deniedCents: Cents;
  requestedCents: Cents;
  requestCount: number;
  /** Percent of decided requests that were approved, by the rules or a person. Null when none were decided. */
  approvalRatePct: number | null;
}

export const agentMonth = memoized(
  (data: WorkspaceData, agentId: string, monthKey: string = currentMonthKey(data)): AgentMonth => {
    const totals = statement(data, { agentId, monthKey });
    const budgetCents = budgetFor(data, agentId, monthKey);
    const decided = totals.committed.count + totals.denied.count;
    return {
      agentId,
      monthKey,
      budgetCents,
      committedCents: totals.committed.usdCents,
      remainingCents: budgetCents - totals.committed.usdCents,
      usedPct: budgetCents > 0 ? (totals.committed.usdCents / budgetCents) * 100 : 0,
      waitingCents: totals.waiting.usdCents,
      deniedCents: totals.denied.usdCents,
      requestedCents: totals.requested.usdCents,
      requestCount: totals.requested.count,
      approvalRatePct: decided > 0 ? (totals.committed.count / decided) * 100 : null,
    };
  },
);

/** Every agent's month, in the fixed agent order. */
export const agentMonths = memoized(
  (data: WorkspaceData, monthKey: string = currentMonthKey(data)): readonly AgentMonth[] =>
    Object.keys(data.agents).map((agentId) => agentMonth(data, agentId, monthKey)),
);

function budgetFor(data: WorkspaceData, agentId: string, monthKey: string): Cents {
  const policy = [...data.policyHistory, data.policy].findLast(
    (version) => localParts(version.publishedAt, data.company.timeZone).monthKey <= monthKey,
  );
  return (policy ?? data.policy).rules.monthlyBudget.budgetsCents[agentId] ?? 0;
}

export interface SpendDay {
  /** 1 to 31 */
  day: number;
  dayKey: string;
  committedCents: Cents;
  /** Committed since the first of the month, this day included. */
  totalCents: Cents;
}

/** Committed spend by day, for a burn chart. Stops at today in the current month. */
export const cumulativeSpend = memoized(
  (data: WorkspaceData, filter: LedgerFilter & { monthKey: string }): readonly SpendDay[] => {
    const byDay = new Map<string, Cents>();
    for (const row of filterRows(data, filter)) {
      if (isCommitted(row.outcome)) byDay.set(row.dayKey, (byDay.get(row.dayKey) ?? 0) + row.usdCents);
    }
    const today = currentDayKey(data);
    const days: SpendDay[] = [];
    let totalCents = 0;
    for (let day = 1; day <= daysInMonth(filter.monthKey); day += 1) {
      const dayKey = `${filter.monthKey}-${String(day).padStart(2, "0")}`;
      if (dayKey > today) break;
      const committedCents = byDay.get(dayKey) ?? 0;
      totalCents += committedCents;
      days.push({ day, dayKey, committedCents, totalCents });
    }
    return days;
  },
);
