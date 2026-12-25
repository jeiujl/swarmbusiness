/**
 * The only place totals are computed, so every screen, report and export
 * agrees. Pure functions of the workspace, remembered per workspace object.
 */
export { agentMonth, agentMonths, cumulativeSpend, type AgentMonth, type SpendDay } from "./agents";
export {
  currentDayKey,
  currentMonthKey,
  filterRows,
  isCommitted,
  ledgerRows,
  monthKeys,
  outcomeOf,
  OUTCOME_LABEL,
  OUTCOMES,
  type LedgerFilter,
  type LedgerRow,
} from "./rows";
export { ruleHits, type RuleHit } from "./rules";
export { decisionMix, statement, type Statement, type Tally } from "./statement";
export { vendorSummaries, vendorSummary, type VendorSummary } from "./vendors";
export { exposureCents, waitingList, type WaitingItem } from "./waiting";
