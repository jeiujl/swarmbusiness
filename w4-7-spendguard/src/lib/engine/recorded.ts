import { toUsdCents } from "@/lib/money";
import { localParts } from "@/lib/time";
import type {
  Cents, Decision, EvaluationContext, HistoryEntry, Iso, Policy, PurchaseRequest, WorkspaceData,
} from "@/lib/types";
import { gatherFacts, type Facts } from "./facts";
import type { RelevantHistory } from "./history";
import { reviewLimit } from "./limit";

/** A recorded request and its place in the order of arrival. */
interface Posting {
  position: number;
  request: PurchaseRequest;
  usdCents: Cents;
}

/**
 * A workspace's requests, grouped by what the checks look up. It only ever grows, and every lookup stops at the
 * asking request's own position, so one index serves a workspace and all the earlier versions it grew from.
 */
class RequestIndex {
  private readonly positions = new Map<string, number>();
  private readonly byVendor = new Map<string, Posting[]>();
  private readonly byItem = new Map<string, Posting[]>();
  private readonly byAgentMonth = new Map<string, Posting[]>();

  constructor(private readonly company: WorkspaceData["company"]) {}

  get size(): number {
    return this.positions.size;
  }

  add(request: PurchaseRequest): void {
    const usdCents = toUsdCents(request.amountCents, request.currency, this.company);
    const posting = { position: this.size, request, usdCents };
    this.positions.set(request.id, posting.position);
    file(this.byVendor, request.vendorId, posting);
    file(this.byItem, request.itemKey, posting);
    file(this.byAgentMonth, this.monthOf(request), posting);
  }

  positionOf(requestId: string): number {
    return this.positions.get(requestId) ?? Infinity;
  }

  relevantTo(request: PurchaseRequest): { [Group in keyof RelevantHistory]: readonly Posting[] } {
    return {
      sameVendor: this.byVendor.get(request.vendorId) ?? [],
      sameItem: this.byItem.get(request.itemKey) ?? [],
      sameMonth: this.byAgentMonth.get(this.monthOf(request)) ?? [],
    };
  }

  private monthOf(request: PurchaseRequest): string {
    return `${request.agentId} ${localParts(request.submittedAt, this.company.timeZone).monthKey}`;
  }
}

function file(groups: Map<string, Posting[]>, key: string, posting: Posting): void {
  const group = groups.get(key);
  if (group) group.push(posting);
  else groups.set(key, [posting]);
}

const indexes = new WeakMap<WorkspaceData["order"], RequestIndex>();

function indexOf(data: WorkspaceData): RequestIndex {
  let index = indexes.get(data.order);
  if (!index) {
    index = new RequestIndex(data.company);
    for (const id of data.order) index.add(data.requests[id]);
    indexes.set(data.order, index);
  }
  return index;
}

/** Hands the index on to a workspace that gained one request, so that building a long history stays fast. */
export function extendIndex(before: WorkspaceData, after: WorkspaceData, added: PurchaseRequest): void {
  const index = indexOf(before);
  // Someone else already built on the same workspace. `after` then gets an index of its own on first use.
  if (index.size !== before.order.length) return;
  index.add(added);
  indexes.set(after.order, index);
}

const STATE: Record<Decision, HistoryEntry["state"]> = { APPROVE: "purchased", REVIEW: "waiting", DENY: "denied" };

/** A recorded request as it stood at an instant. */
function entryAt(data: WorkspaceData, request: PurchaseRequest, usdCents: Cents, at: Iso): HistoryEntry {
  const evaluation = data.evaluations[request.id];
  const review = data.reviews[request.id];
  // Only waiting requests are ever re-scored, so one that was scored again later was still waiting then.
  if (evaluation.evaluatedAt > at) return { request, usdCents, state: "waiting", review: null };
  if (review && review.at <= at) {
    return { request, usdCents, state: review.verdict === "APPROVED" ? "purchased" : "denied", review };
  }
  return { request, usdCents, state: STATE[evaluation.decision], review: null };
}

/** The recorded facts about a request, as they were when it was submitted. */
export function recordedFacts(data: WorkspaceData, request: PurchaseRequest): Facts {
  const index = indexOf(data);
  const end = Math.min(index.positionOf(request.id), data.order.length);
  const asOf = (postings: readonly Posting[]): HistoryEntry[] => {
    const entries: HistoryEntry[] = [];
    for (const { position, request: earlier, usdCents } of postings) {
      if (position >= end) break;
      if (earlier.submittedAt > request.submittedAt) continue;
      entries.push(entryAt(data, earlier, usdCents, request.submittedAt));
    }
    return entries;
  };
  const relevant = index.relevantTo(request);
  const history = {
    sameVendor: asOf(relevant.sameVendor),
    sameItem: asOf(relevant.sameItem),
    sameMonth: asOf(relevant.sameMonth),
  };
  const around = { company: data.company, vendors: data.vendors, agents: agentsAsOf(data, request) };
  return gatherFacts(request, around, history, highestLimitSince(data, request));
}

/**
 * The agents as they were when the request was submitted. Freezing one stops what it asks for from then on. It does
 * not reach back, so a person still decides what was already waiting.
 */
function agentsAsOf(data: WorkspaceData, request: PurchaseRequest): WorkspaceData["agents"] {
  const recorded = data.evaluations[request.id];
  if (!recorded) return data.agents;
  const agent = data.agents[request.agentId];
  const frozen = recorded.checks.some(({ evidence }) => evidence?.kind === "scope" && evidence.frozen);
  return frozen === agent.frozen ? data.agents : { ...data.agents, [agent.id]: { ...agent, frozen } };
}

/** The highest review limit the request's agent has been held to since the request arrived. */
function highestLimitSince(data: WorkspaceData, request: PurchaseRequest): Cents {
  const agent = data.agents[request.agentId];
  if (!agent) return 0;
  let highest = 0;
  for (let version = data.policyHistory.length - 1; version >= 0; version -= 1) {
    const policy = data.policyHistory[version];
    highest = Math.max(highest, reviewLimit(policy.rules, agent)?.cents ?? 0);
    // One published in the same instant may have come after the request, so the version before it counts as well.
    if (policy.publishedAt < request.submittedAt) break;
  }
  return highest;
}

/** What `contextFor` adds to a context so that `evaluate` agrees with the workspace's own scoring to the letter. */
export interface RecordedContext extends EvaluationContext {
  limitFacedCents?: Cents;
}

/**
 * Context for a request: every earlier request in the state it had when this one was submitted, and its agent frozen
 * or not, as it was then. The policy, unless one is given, and the vendor list are today's.
 */
export function contextFor(data: WorkspaceData, request: PurchaseRequest, policy: Policy = data.policy): EvaluationContext {
  const end = Math.min(indexOf(data).positionOf(request.id), data.order.length);
  const inDollars = ({ amountCents, currency }: PurchaseRequest) => toUsdCents(amountCents, currency, data.company);
  const history = data.order
    .slice(0, end)
    .map((id) => data.requests[id])
    .filter((earlier) => earlier.submittedAt <= request.submittedAt)
    .map((earlier) => entryAt(data, earlier, inDollars(earlier), request.submittedAt));
  const context: RecordedContext = {
    company: data.company,
    policy,
    agents: agentsAsOf(data, request),
    vendors: data.vendors,
    history,
    limitFacedCents: highestLimitSince(data, request),
  };
  return context;
}
