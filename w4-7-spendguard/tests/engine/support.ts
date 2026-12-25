import { COMPANY } from "@/lib/data/company";
import { toUsdCents } from "@/lib/money";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { addMs, DAY, fromLocal, HOUR } from "@/lib/time";
import type {
  Agent, CategoryId, Evaluation, EvaluationContext, HistoryEntry, Iso, Person, Policy, PolicyRules, PurchaseRequest,
  Review, RuleCheck, RuleId, Vendor,
} from "@/lib/types";

/** Thursday, December 17, 2026, 10:46 AM ET: a working morning. Every test starts here unless it says otherwise. */
export const NOW = fromLocal("2026-12-17 10:46");

export const daysAgo = (days: number, from: Iso = NOW): Iso => addMs(from, -days * DAY);
export const hoursAgo = (hours: number, from: Iso = NOW): Iso => addMs(from, -hours * HOUR);

export const MARISOL: Person = { id: "marisol-vega", name: "Marisol Vega", title: "Controller" };
export const TOBIAS: Person = { id: "tobias-lindqvist", name: "Tobias Lindqvist", title: "Chief Financial Officer" };
export const IFEOMA: Person = { id: "ifeoma-okafor", name: "Ifeoma Okafor", title: "Director of Procurement" };
export const REVIEWERS = [MARISOL, TOBIAS, IFEOMA];

function agent(
  id: string,
  name: string,
  owner: [string, string],
  allowed: CategoryId[],
  ownerLimitCents: number | null = null,
): Agent {
  return {
    id,
    name,
    purpose: `Buys for ${owner[1]}`,
    department: "Operations",
    owner: { id: owner[0].toLowerCase().replace(/\W+/g, "-"), name: owner[0], title: owner[1] },
    allowedCategories: allowed,
    ownerLimitCents,
    frozen: false,
  };
}

export const AGENTS: Record<string, Agent> = Object.fromEntries(
  [
    agent(
      "procurement",
      "Procurement Agent",
      ["Ifeoma Okafor", "Director of Procurement"],
      ["saas", "api-credits", "hardware", "office", "data", "telecom"],
    ),
    agent(
      "marketing-ops",
      "Marketing Ops Agent",
      ["Caleb Renner", "VP Marketing"],
      ["advertising", "saas", "events", "data"],
    ),
    agent(
      "dev-infra",
      "Dev Infra Agent",
      ["Priyanka Raman", "Head of Platform Engineering"],
      ["cloud", "dev-tools", "api-credits", "saas"],
    ),
    agent("office-ops", "Office Ops Agent", ["Joanne Kessler", "Office Manager"], ["office", "events"], 1_500_00),
    agent("travel", "Travel Desk Agent", ["Samir Haddad", "Travel Coordinator"], ["travel", "events"], 2_500_00),
    agent(
      "fleet-ops",
      "Fleet Ops Agent",
      ["Wendell Brooks", "Fleet Operations Manager"],
      ["hardware", "telecom", "contractors", "saas"],
    ),
  ].map((item) => [item.id, item]),
);

export function vendor(id: string, name: string, overrides: Partial<Vendor> = {}): Vendor {
  return {
    id,
    name,
    domain: `${id}.example`,
    category: "saas",
    status: "approved",
    riskLevel: "low",
    riskNote: "",
    typicalPrice: { lowCents: 10_00, highCents: 20_000_00, cycle: "one-time", per: "order" },
    statusChangedAt: fromLocal("2026-03-02 09:00"),
    statusChangedBy: "Ifeoma Okafor",
    ...overrides,
  };
}

export const VENDORS: Record<string, Vendor> = Object.fromEntries(
  [
    vendor("openai", "OpenAI", { category: "api-credits" }),
    vendor("github", "GitHub", { category: "dev-tools" }),
    vendor("datadog", "Datadog", { category: "cloud" }),
    vendor("notion", "Notion"),
    vendor("dell", "Dell", { category: "hardware" }),
    vendor("tokenquay", "Tokenquay", { category: "api-credits", status: "unknown", riskLevel: "medium" }),
    vendor("notlon", "Notlon", { status: "unknown", riskLevel: "high" }),
    vendor("leadmoor", "Leadmoor Direct", { category: "data", status: "blocked", riskLevel: "high" }),
  ].map((item) => [item.id, item]),
);

let counter = 0;

/**
 * A request that no rule objects to when the history holds `settled()`: a $1,200 one-time purchase from an approved,
 * familiar vendor. Each test changes only what it is about.
 */
export function request(overrides: Partial<PurchaseRequest> = {}): PurchaseRequest {
  counter += 1;
  return {
    id: `REQ-${5000 + counter}`,
    agentId: "dev-infra",
    vendorId: "datadog",
    category: "cloud",
    item: "Infrastructure monitoring, 40 hosts",
    itemKey: "infra-monitoring",
    amountCents: 1_200_00,
    currency: "USD",
    billingCycle: "one-time",
    submittedAt: NOW,
    justification: "Covers the hosts added for the winter freight peak.",
    linkedRequestIds: [],
    renewalOf: null,
    source: "history",
    ...overrides,
  };
}

/** An earlier request and where it stood. `at` sets its submission time. */
export function past(
  at: Iso,
  overrides: Partial<PurchaseRequest> = {},
  state: HistoryEntry["state"] = "purchased",
): HistoryEntry {
  const earlier = request({ submittedAt: at, ...overrides });
  return {
    request: earlier,
    usdCents: toUsdCents(earlier.amountCents, earlier.currency, COMPANY),
    state,
    review: null,
  };
}

/** An earlier request that a person turned down. */
export function deniedByPerson(
  at: Iso,
  deniedAt: Iso,
  overrides: Partial<PurchaseRequest> = {},
  reviewer = IFEOMA,
): HistoryEntry {
  const entry = past(at, overrides, "denied");
  const review: Review = {
    requestId: entry.request.id,
    verdict: "DENIED",
    reviewer,
    note: "Not needed this quarter.",
    at: deniedAt,
  };
  return { ...entry, review };
}

/** Three old purchases of the default item, well outside every window, so price and vendor are both familiar. */
export const settled = (): HistoryEntry[] => [past(daysAgo(120)), past(daysAgo(90)), past(daysAgo(60))];

type RuleOverrides = { [Rule in keyof PolicyRules]?: Partial<PolicyRules[Rule]> };

export function rulesWith(overrides: RuleOverrides = {}): PolicyRules {
  const rules = structuredClone(DEFAULT_RULES);
  for (const [id, change] of Object.entries(overrides)) Object.assign(rules[id as RuleId], change);
  return rules;
}

export function policyWith(overrides: RuleOverrides = {}): Policy {
  return {
    version: 3,
    publishedAt: fromLocal("2026-11-02 09:00"),
    publishedBy: "Tobias Lindqvist",
    note: "",
    approvals: { ...DEFAULT_APPROVALS },
    rules: rulesWith(overrides),
  };
}

export interface World {
  history?: HistoryEntry[];
  rules?: RuleOverrides;
  agents?: Record<string, Partial<Agent>>;
  vendors?: Record<string, Partial<Vendor>>;
}

export function context({ history = settled(), rules = {}, agents = {}, vendors = {} }: World = {}): EvaluationContext {
  return {
    company: COMPANY,
    policy: policyWith(rules),
    agents: patch(AGENTS, agents),
    vendors: patch(VENDORS, vendors),
    history: [...history].sort((a, b) => a.request.submittedAt.localeCompare(b.request.submittedAt)),
  };
}

function patch<Item>(items: Record<string, Item>, changes: Record<string, Partial<Item>>): Record<string, Item> {
  const next = { ...items };
  for (const [id, change] of Object.entries(changes)) next[id] = { ...items[id], ...change };
  return next;
}

export function check(evaluation: Evaluation, ruleId: RuleId): RuleCheck {
  const found = evaluation.checks.find((item) => item.ruleId === ruleId);
  if (!found) throw new Error(`No check for ${ruleId}`);
  return found;
}

/** The evidence of one check, narrowed to the kind the test expects. */
export function evidence<Kind extends NonNullable<RuleCheck["evidence"]>["kind"]>(
  evaluation: Evaluation,
  ruleId: RuleId,
  kind: Kind,
): Extract<RuleCheck["evidence"], { kind: Kind }> {
  const found = check(evaluation, ruleId).evidence;
  if (found?.kind !== kind) throw new Error(`Expected ${kind} evidence on ${ruleId}, found ${found?.kind ?? "none"}`);
  return found as Extract<RuleCheck["evidence"], { kind: Kind }>;
}

/** The points of each ledger line, by its id. */
export function ledger(evaluation: Evaluation): Record<string, number> {
  return Object.fromEntries(evaluation.confidenceLedger.map((line) => [line.id, line.points]));
}
