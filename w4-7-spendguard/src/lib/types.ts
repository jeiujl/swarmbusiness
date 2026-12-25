/**
 * The shared domain model. Every module (engine, seeded data, store, API, UI)
 * builds on these types, so a change here is a change everywhere.
 */

/** Integer minor units. $48.00 is 4800. Money is never stored as a float. */
export type Cents = number;

/** ISO 8601 instant in UTC, e.g. "2026-12-17T15:40:00.000Z". */
export type Iso = string;

export type Currency = "USD" | "EUR" | "GBP" | "CAD";

/** "usage" covers metered bills and top-ups that have no fixed renewal date. */
export type BillingCycle = "one-time" | "monthly" | "annual" | "usage";

export type Decision = "APPROVE" | "REVIEW" | "DENY";

/** What a rule does when it triggers. */
export type RuleAction = "REVIEW" | "DENY";

export type VendorStatus = "approved" | "unknown" | "blocked";

export type CategoryId =
  | "saas"
  | "api-credits"
  | "cloud"
  | "dev-tools"
  | "advertising"
  | "data"
  | "hardware"
  | "office"
  | "contractors"
  | "travel"
  | "events"
  | "telecom"
  | "training"
  | "gift-cards"
  | "crypto";

export interface Category {
  id: CategoryId;
  label: string;
}

export interface Person {
  id: string;
  name: string;
  title: string;
}

export interface Company {
  name: string;
  timeZone: string;
  /** Shown beside every time: "ET". */
  timeZoneLabel: string;
  /** Fixed reference rates to USD. The engine compares everything in USD. */
  fxToUsd: Record<Currency, number>;
}

/** A purchasing agent and the rules its owner has set for it. */
export interface Agent {
  id: string;
  name: string;
  purpose: string;
  department: string;
  owner: Person;
  /** Owner rule: the only categories this agent may buy. */
  allowedCategories: CategoryId[];
  /** Owner rule: a stricter per-purchase review limit than the company's, or null. */
  ownerLimitCents: Cents | null;
  /** A frozen agent cannot buy anything until someone unfreezes it. */
  frozen: boolean;
}

export interface Vendor {
  id: string;
  name: string;
  /** Display only. Invented vendors use the reserved ".example" domain. */
  domain: string;
  category: CategoryId;
  status: VendorStatus;
  riskLevel: "low" | "medium" | "high";
  riskNote: string;
  /** What one charge from this vendor usually comes to, in USD. `per` reads "month", "order", "top-up". */
  typicalPrice: { lowCents: Cents; highCents: Cents; cycle: BillingCycle; per: string };
  statusChangedAt: Iso;
  statusChangedBy: string;
}

/** A purchase an agent proposes. Immutable once submitted. */
export interface PurchaseRequest {
  id: string;
  agentId: string;
  vendorId: string;
  category: CategoryId;
  /** The line item as the agent describes it: "LLM API credits, annual prepay". */
  item: string;
  /** What the item is, whoever sells it: "llm-api-credits". Duplicate and price checks compare on this. */
  itemKey: string;
  /** In `currency`, not USD. */
  amountCents: Cents;
  currency: Currency;
  billingCycle: BillingCycle;
  submittedAt: Iso;
  /** The agent's own words. */
  justification: string;
  /** Earlier purchases the agent cited. */
  linkedRequestIds: string[];
  /** The earlier purchase this one renews, if the agent says it is a renewal. */
  renewalOf: string | null;
  source: "history" | "stream" | "manual" | "api";
}

// ---------------------------------------------------------------------------
// Policy
// ---------------------------------------------------------------------------

export type RuleId =
  | "blockedVendors"
  | "approvedVendors"
  | "newVendor"
  | "blockedCategories"
  | "agentScope"
  | "transactionLimit"
  | "monthlyBudget"
  | "priceDeviation"
  | "duplicateWindow"
  | "splitPurchase"
  | "businessHours"
  | "confidenceFloor";

export interface PolicyRules {
  /** Always denies. */
  blockedVendors: { enabled: boolean };
  /** Unlisted vendors at or above `allowUnderCents` trigger `action`. */
  approvedVendors: { enabled: boolean; allowUnderCents: Cents; action: RuleAction };
  /** The first purchase from a vendor triggers `action` above this amount. */
  newVendor: { enabled: boolean; thresholdCents: Cents; action: RuleAction };
  /** Always denies. */
  blockedCategories: { enabled: boolean; categories: CategoryId[] };
  /** Buying outside the categories the owner allows. A frozen agent is always denied. */
  agentScope: { enabled: boolean; action: RuleAction };
  transactionLimit: { enabled: boolean; reviewAboveCents: Cents; denyAboveCents: Cents };
  /** Review when a purchase would pass the budget; deny when it would pass it by more than `denyOverPct`. */
  monthlyBudget: { enabled: boolean; budgetsCents: Record<string, Cents>; denyOverPct: number };
  priceDeviation: { enabled: boolean; maxIncreasePct: number; action: RuleAction };
  duplicateWindow: { enabled: boolean; days: number; action: RuleAction };
  splitPurchase: { enabled: boolean; windowHours: number; action: RuleAction };
  /** Local company time. `endHour` is exclusive. */
  businessHours: {
    enabled: boolean;
    startHour: number;
    endHour: number;
    weekdaysOnly: boolean;
    aboveCents: Cents;
    action: RuleAction;
  };
  /** A purchase no rule objects to still goes to review below this confidence. */
  confidenceFloor: { enabled: boolean; minimum: number };
}

export interface ApprovalSettings {
  /** Purchases above this need a second person to approve. Null turns it off. */
  secondApproverAboveCents: Cents | null;
}

export interface PolicyDraft {
  rules: PolicyRules;
  approvals: ApprovalSettings;
}

export interface Policy extends PolicyDraft {
  version: number;
  publishedAt: Iso;
  publishedBy: string;
  note: string;
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

/** `off`: the rule is disabled. `na`: it cannot apply to this request. */
export type CheckStatus = "pass" | "review" | "deny" | "off" | "na";

/** The numbers behind a check, so the UI can draw them without recomputing. */
export type CheckEvidence =
  | {
      kind: "vendor";
      status: VendorStatus;
      purchases: number;
      firstPurchaseAt: Iso | null;
      /** Approved vendor whose name this one closely imitates. */
      lookalikeOf: string | null;
    }
  | { kind: "scope"; category: CategoryId; allowed: CategoryId[]; frozen: boolean }
  | { kind: "limit"; reviewAboveCents: Cents; denyAboveCents: Cents; setBy: "company" | "owner" }
  | {
      kind: "budget";
      monthKey: string;
      budgetCents: Cents;
      /** Approved spend this month before this request. */
      committedCents: Cents;
      /** Still waiting for review this month, not counted in `projectedCents`. */
      waitingCents: Cents;
      projectedCents: Cents;
    }
  | {
      kind: "price";
      basis: "history" | "vendor-range";
      baselineCents: Cents;
      /** Percent above (positive) or below (negative) the baseline. */
      deviationPct: number;
      samples: { requestId: string; at: Iso; usdCents: Cents }[];
    }
  | {
      kind: "duplicate";
      matches: {
        requestId: string;
        vendorId: string;
        at: Iso;
        usdCents: Cents;
        daysApart: number;
        sameVendor: boolean;
        /** Where the earlier request stood when this one arrived. "denied" means a person turned it down. */
        state: HistoryEntry["state"];
        /** Percent difference in amount against the match. */
        amountDeltaPct: number;
      }[];
    }
  | {
      kind: "split";
      /** Every piece including this request, oldest first. */
      pieces: { requestId: string; at: Iso; item: string; usdCents: Cents }[];
      totalCents: Cents;
      limitCents: Cents;
      hoursSpan: number;
    }
  | { kind: "hours"; hour: number; minute: number; weekday: number; startHour: number; endHour: number }
  | { kind: "confidence"; value: number; minimum: number };

export interface RuleCheck {
  ruleId: RuleId;
  status: CheckStatus;
  /** One plain sentence: what the check found. */
  finding: string;
  /** Risk points added when triggered, otherwise 0. */
  risk: number;
  evidence: CheckEvidence | null;
}

/** One line of the confidence ledger. Lines sum from 100 to `Evaluation.confidence`. */
export interface ConfidenceLine {
  id: string;
  ruleId: RuleId | null;
  label: string;
  points: number;
}

export interface SimilarPurchase {
  requestId: string;
  relation: "same-item-same-vendor" | "same-item-other-vendor" | "same-vendor";
  daysApart: number;
}

export interface Evaluation {
  requestId: string;
  decision: Decision;
  /**
   * 0 to 100: how well the evidence supports deciding this without a person.
   * It starts at 100 and loses points for every gap or contradiction found.
   */
  confidence: number;
  /** 0 to 100: the sum of triggered risk points, capped. */
  risk: number;
  usdCents: Cents;
  /** One check per rule, always in RULE_ORDER. */
  checks: RuleCheck[];
  triggered: RuleId[];
  /** The single most important reason, short enough for a table row. */
  headline: string;
  /** Full plain-English reasons, most important first. */
  reasons: string[];
  /** Starts at 100 and foots to `confidence`. */
  confidenceLedger: ConfidenceLine[];
  similar: SimilarPurchase[];
  policyVersion: number;
  evaluatedAt: Iso;
  /** Which decision provider produced this. */
  provider: string;
}

/** An earlier request and where it stood when the new one arrived. */
export interface HistoryEntry {
  request: PurchaseRequest;
  usdCents: Cents;
  /** purchased: approved by the rules or a person. waiting: still in review. denied: stopped. */
  state: "purchased" | "waiting" | "denied";
  /** The final verdict a person had given by then, if any. */
  review: Review | null;
}

export interface EvaluationContext {
  company: Company;
  policy: Policy;
  agents: Record<string, Agent>;
  vendors: Record<string, Vendor>;
  /** Every earlier request, oldest first, in its state as of the new request's arrival. */
  history: HistoryEntry[];
}

// ---------------------------------------------------------------------------
// Policy simulation
// ---------------------------------------------------------------------------

export interface DecisionTotals {
  count: number;
  usdCents: Cents;
}

export interface SimulationMove {
  requestId: string;
  from: Decision;
  to: Decision;
  usdCents: Cents;
  /** Rules that trigger under the draft but not under the live policy. */
  added: RuleId[];
  /** Rules that trigger under the live policy but not under the draft. */
  removed: RuleId[];
  /** The draft evaluation's headline. */
  headline: string;
}

/** Every request re-scored under the live policy and a draft, against the same recorded history. */
export interface SimulationResult {
  scored: number;
  live: Record<Decision, DecisionTotals>;
  draft: Record<Decision, DecisionTotals>;
  /** matrix[from][to], including the requests that stay put. */
  matrix: Record<Decision, Record<Decision, DecisionTotals>>;
  /** Largest amount first. */
  moves: SimulationMove[];
  /** Change in spend denied: draft minus live. */
  blockedChangeCents: Cents;
  /** Change in spend held for a person: draft minus live. */
  delayedChangeCents: Cents;
}

// ---------------------------------------------------------------------------
// Human review
// ---------------------------------------------------------------------------

export interface Review {
  requestId: string;
  verdict: "APPROVED" | "DENIED";
  reviewer: Person;
  note: string;
  at: Iso;
}

/** Steps taken on a request before its final verdict. */
export interface CaseEvent {
  id: string;
  requestId: string;
  kind: "question" | "answer" | "escalation" | "first-approval";
  by: { type: "person" | "agent"; name: string; title: string | null };
  at: Iso;
  text: string;
}

/** Where a request ended up once people are taken into account. */
export type Outcome =
  | "auto-approved"
  | "approved-by-reviewer"
  | "waiting"
  | "auto-denied"
  | "denied-by-reviewer";

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------

export type AuditKind =
  | "system.seeded"
  | "request.decided"
  | "request.rescored"
  | "review.approved"
  | "review.denied"
  | "review.first-approval"
  | "review.question"
  | "review.answer"
  | "review.escalated"
  | "policy.published"
  | "vendor.added"
  | "vendor.status"
  | "vendor.note"
  | "agent.frozen"
  | "agent.unfrozen"
  | "export.created";

/** Append-only. Each event's hash covers its content and the previous hash. */
export interface AuditEvent {
  seq: number;
  at: Iso;
  kind: AuditKind;
  actor: { type: "engine" | "person" | "agent" | "system"; name: string; title: string | null };
  /** One plain sentence. */
  summary: string;
  /** Reviewer note, policy change list, or other supporting text. */
  detail: string | null;
  requestId: string | null;
  vendorId: string | null;
  agentId: string | null;
  decision: Decision | null;
  confidence: number | null;
  usdCents: Cents | null;
  prevHash: string;
  hash: string;
}

// ---------------------------------------------------------------------------
// Workspace data: everything the console, the exports, and the API read
// ---------------------------------------------------------------------------

export interface WorkspaceData {
  company: Company;
  /** People who may review purchases. The first is signed in when the demo opens. */
  reviewers: Person[];
  agents: Record<string, Agent>;
  vendors: Record<string, Vendor>;
  requests: Record<string, PurchaseRequest>;
  /** Request ids in arrival order, oldest first. */
  order: string[];
  /** The decision recorded when each request arrived, or was last re-scored while waiting. */
  evaluations: Record<string, Evaluation>;
  reviews: Record<string, Review>;
  caseEvents: Record<string, CaseEvent[]>;
  policy: Policy;
  policyHistory: Policy[];
  audit: AuditEvent[];
  /** The demo clock. It moves only when something happens. */
  clock: Iso;
}
