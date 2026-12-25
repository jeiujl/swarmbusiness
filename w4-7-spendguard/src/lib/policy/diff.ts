import { CATEGORIES } from "@/lib/data/categories";
import { count, hourWords } from "@/lib/engine/words/phrases";
import { formatDollars, formatPercent } from "@/lib/money";
import type { Agent, Cents, PolicyDraft, PolicyRules, RuleAction, RuleId } from "@/lib/types";
import { RULE_BY_ID } from "./rules";

export interface PolicyChange {
  /** Null for the second approver, which is not one of the twelve rules. */
  ruleId: RuleId | null;
  label: string;
  before: string;
  after: string;
}

/** One setting and how a person reads it. Settings that are read together, like opening hours, share one. */
interface Setting {
  ruleId: RuleId | null;
  label: string;
  read: (draft: PolicyDraft) => string;
}

type Named = Record<string, Pick<Agent, "name">>;

/** What a draft changes, in words and in rule order. Pass the agents to name them in budget changes. */
export function diffPolicies(before: PolicyDraft, after: PolicyDraft, agents: Named = {}): PolicyChange[] {
  return [...SETTINGS.slice(0, BUDGETS_AT), ...budgets(before, after, agents), ...SETTINGS.slice(BUDGETS_AT)]
    .map(({ ruleId, label, read }) => ({ ruleId, label, before: read(before), after: read(after) }))
    .filter((change) => change.before !== change.after);
}

function setting<Rule extends RuleId>(ruleId: Rule, label: string, read: (rule: PolicyRules[Rule]) => string): Setting {
  return { ruleId, label, read: (draft) => read(draft.rules[ruleId]) };
}

const onOrOff = (ruleId: RuleId): Setting =>
  setting(ruleId, RULE_BY_ID[ruleId].name, (rule) => (rule.enabled ? "On" : "Off"));

const actionWords = (action: RuleAction): string => (action === "DENY" ? "Deny" : "Review");

const SETTINGS: readonly Setting[] = [
  onOrOff("blockedVendors"),
  onOrOff("approvedVendors"),
  setting("approvedVendors", "Unlisted vendors allowed under", (rule) => formatDollars(rule.allowUnderCents)),
  setting("approvedVendors", "Purchases from unlisted vendors", (rule) => actionWords(rule.action)),
  onOrOff("newVendor"),
  setting("newVendor", "First purchases allowed up to", (rule) => formatDollars(rule.thresholdCents)),
  setting("newVendor", "Larger first purchases", (rule) => actionWords(rule.action)),
  onOrOff("blockedCategories"),
  setting("blockedCategories", "Blocked categories", ({ categories }) => {
    const labels = CATEGORIES.filter((category) => categories.includes(category.id)).map((category) => category.label);
    return labels.length > 0 ? labels.join(", ") : "None";
  }),
  onOrOff("agentScope"),
  setting("agentScope", "Purchases outside an agent's scope", (rule) => actionWords(rule.action)),
  onOrOff("transactionLimit"),
  setting("transactionLimit", "Review purchases above", (rule) => formatDollars(rule.reviewAboveCents)),
  setting("transactionLimit", "Deny purchases above", (rule) => formatDollars(rule.denyAboveCents)),
  onOrOff("monthlyBudget"),
  setting("monthlyBudget", "Deny when over budget by more than", (rule) => formatPercent(rule.denyOverPct, 2)),
  onOrOff("priceDeviation"),
  setting("priceDeviation", "Price increase allowed", (rule) => formatPercent(rule.maxIncreasePct, 2)),
  setting("priceDeviation", "Larger price increases", (rule) => actionWords(rule.action)),
  onOrOff("duplicateWindow"),
  setting("duplicateWindow", "Duplicate window", (rule) => count(rule.days, "day")),
  setting("duplicateWindow", "Possible duplicates", (rule) => actionWords(rule.action)),
  onOrOff("splitPurchase"),
  setting("splitPurchase", "Split purchase window", (rule) => count(rule.windowHours, "hour")),
  setting("splitPurchase", "Split purchases", (rule) => actionWords(rule.action)),
  onOrOff("businessHours"),
  setting("businessHours", "Working hours", (rule) => `${hourWords(rule.startHour)} to ${hourWords(rule.endHour)}`),
  setting("businessHours", "Working days", (rule) => (rule.weekdaysOnly ? "Monday to Friday" : "Every day")),
  setting("businessHours", "Off-hours purchases checked above", (rule) => formatDollars(rule.aboveCents)),
  setting("businessHours", "Larger off-hours purchases", (rule) => actionWords(rule.action)),
  onOrOff("confidenceFloor"),
  setting("confidenceFloor", "Lowest confidence approved without a person", (rule) => formatPercent(rule.minimum, 2)),
  {
    ruleId: null,
    label: "Second approver needed above",
    read: ({ approvals: { secondApproverAboveCents } }) =>
      secondApproverAboveCents === null ? "Off" : formatDollars(secondApproverAboveCents),
  },
];

/** Budgets follow the switch of their rule. */
const BUDGETS_AT = SETTINGS.findIndex((item) => item.ruleId === "monthlyBudget") + 1;

function budgets(before: PolicyDraft, after: PolicyDraft, agents: Named): Setting[] {
  const agentIds = new Set([before, after].flatMap(({ rules }) => Object.keys(rules.monthlyBudget.budgetsCents)));
  return [...agentIds].map((id) =>
    setting("monthlyBudget", `Budget for ${agents[id] ? `the ${agents[id].name}` : id}`, ({ budgetsCents }) => {
      const budget: Cents | undefined = budgetsCents[id];
      return budget === undefined ? "None" : formatDollars(budget);
    }),
  );
}
