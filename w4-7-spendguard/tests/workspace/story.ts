import * as fc from "fast-check";
import { DEFAULT_APPROVALS, DEFAULT_RULES } from "@/lib/policy/defaults";
import { diffPolicies } from "@/lib/policy/diff";
import { RULE_ORDER } from "@/lib/policy/rules";
import { addMs, DAY, HOUR, MINUTE } from "@/lib/time";
import type {
  CategoryId, PolicyDraft, PolicyRules, PurchaseRequest, VendorStatus, WorkspaceData,
} from "@/lib/types";
import { applyCommand, type Command, nextRequestId } from "@/lib/workspace/commands";
import { AGENTS, request, REVIEWERS, vendor, VENDORS } from "../engine/support";
import { approve, emptyWorkspace, freeze, OPENED, publish, run } from "./support";

/** Ordinary amounts, and both sides of every default limit, so that rules often meet at their boundaries. */
const AMOUNTS = [
  12_00, 25_00, 40_00, 75_00, 99_99, 100_00, 250_00, 250_01, 500_00, 500_01, 640_00, 900_00, 1_200_00, 1_200_00,
  1_450_00, 2_400_00, 2_600_00, 3_100_00, 4_840_00, 4_890_00, 5_000_00, 5_000_01, 7_200_00, 10_000_01, 12_600_00,
  25_000_01,
];
const GAPS = [0, 5 * MINUTE, 40 * MINUTE, 3 * HOUR, 7 * HOUR, 26 * HOUR, 49 * HOUR, 6 * DAY, 24 * DAY];

/** What the agents usually buy. A few vendors and items keep coming back, so the history matters. */
const WANTS: { agentId: string; vendorId: string; itemKey: string; category: CategoryId }[] = [
  { agentId: "dev-infra", vendorId: "datadog", itemKey: "infra-monitoring", category: "cloud" },
  { agentId: "dev-infra", vendorId: "openai", itemKey: "llm-credits", category: "api-credits" },
  { agentId: "dev-infra", vendorId: "github", itemKey: "source-hosting", category: "dev-tools" },
  { agentId: "procurement", vendorId: "openai", itemKey: "llm-credits", category: "api-credits" },
  { agentId: "procurement", vendorId: "dell", itemKey: "rugged-tablet", category: "hardware" },
  { agentId: "office-ops", vendorId: "notion", itemKey: "event-planner", category: "events" },
];

/** Vendors that somebody may add later. One of them imitates a vendor that is already approved. */
const NEWCOMERS = [
  vendor("harborline-print", "Harborline Print", { category: "office" }),
  vendor("datad0g", "Datad0g", { category: "cloud", status: "unknown" }),
];

const pick = <Item>(items: readonly Item[]) => fc.constantFrom(...items);
const often = <Item>(usual: fc.Arbitrary<Item>, unusual: fc.Arbitrary<Item>, weight = 6) =>
  fc.oneof({ weight, arbitrary: usual }, { weight: 1, arbitrary: unusual });

const agentIds = ["dev-infra", "procurement", "office-ops"];
const vendorIds = Object.keys(VENDORS);
const gap = pick(GAPS);
const maybe = <Item>(unusual: fc.Arbitrary<Item>, weight?: number) =>
  often<Item | null>(fc.constant(null), unusual, weight);

const purchase = fc.record({
  kind: fc.constant("submit" as const),
  want: pick(WANTS),
  otherAgent: maybe(pick(agentIds)),
  otherVendor: maybe(pick([...vendorIds, ...NEWCOMERS.map((newcomer) => newcomer.id)]), 4),
  otherCategory: often<CategoryId | null>(fc.constant(null), pick(["gift-cards", "travel", "saas"]), 14),
  cycle: pick(["one-time", "monthly", "annual", "usage"] as const),
  amountCents: often(pick(AMOUNTS), fc.integer({ min: 1, max: 9_000_00 })),
  currency: often(fc.constant("USD" as const), pick(["EUR", "GBP", "CAD"] as const)),
  justification: often(fc.constant("Covers the hosts added for the winter freight peak."), pick(["Needed now", ""])),
  claimsRenewal: fc.boolean(),
  // Some requests only reach the workspace days after the agent wrote them.
  daysLate: often(fc.constant(0), pick([1, 5]), 9),
  gap,
});

const step = fc.oneof(
  { weight: 18, arbitrary: purchase },
  {
    weight: 6,
    arbitrary: fc.record({
      kind: fc.constant("review" as const),
      which: fc.nat(),
      who: pick(REVIEWERS),
      denies: fc.boolean(),
      gap,
    }),
  },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant("policy" as const), draft: edits(), gap }) },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("vendor" as const),
      which: fc.nat(),
      status: often(pick<VendorStatus>(["approved", "unknown"]), fc.constant("blocked"), 4),
      gap,
    }),
  },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("newcomer" as const), vendor: pick(NEWCOMERS), gap }) },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("note" as const),
      vendorId: pick(vendorIds),
      riskLevel: pick(["low", "medium", "high"] as const),
      gap,
    }),
  },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("freeze" as const), which: fc.nat(), gap }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant("export" as const), gap }) },
);

export type Step = typeof step extends fc.Arbitrary<infer Value> ? Value : never;

export const stories = (constraints: fc.ArrayConstraints = { maxLength: 50 }): fc.Arbitrary<Step[]> =>
  fc.array(step, constraints);
export const purchases = (count: number): fc.Arbitrary<Step[]> =>
  fc.array(purchase, { minLength: count, maxLength: count });

/** Any policy a person could publish. */
export function drafts(): fc.Arbitrary<PolicyDraft> {
  const enabled = often(fc.constant(true), fc.constant(false), 4);
  const action = pick(["REVIEW", "DENY"] as const);
  const dollars = (most: number) => fc.integer({ min: 0, max: most }).map((amount) => amount * 100);
  const categories = pick<CategoryId>(["gift-cards", "crypto", "travel", "api-credits", "events"]);
  return fc.record({
    rules: fc.record({
      blockedVendors: fc.record({ enabled }),
      approvedVendors: fc.record({ enabled, allowUnderCents: dollars(1_000), action }),
      newVendor: fc.record({ enabled, thresholdCents: dollars(5_000), action }),
      blockedCategories: fc.record({ enabled, categories: fc.uniqueArray(categories, { minLength: 1 }) }),
      agentScope: fc.record({ enabled, action }),
      transactionLimit: fc
        .record({ enabled, reviewAboveCents: dollars(12_000), headroom: dollars(20_000) })
        .map(({ headroom, ...rule }) => ({ ...rule, denyAboveCents: rule.reviewAboveCents + headroom })),
      monthlyBudget: fc.record({
        enabled,
        // An agent may also have no budget at all.
        budgetsCents: fc.dictionary(pick(agentIds), dollars(60_000)).map((budgets) => ({ ...budgets })),
        denyOverPct: fc.integer({ min: 0, max: 100 }),
      }),
      priceDeviation: fc.record({ enabled, maxIncreasePct: fc.integer({ min: 0, max: 150 }), action }),
      duplicateWindow: fc.record({ enabled, days: fc.integer({ min: 1, max: 60 }), action }),
      splitPurchase: fc.record({ enabled, windowHours: fc.integer({ min: 1, max: 200 }), action }),
      businessHours: fc
        .record({
          enabled,
          startHour: fc.integer({ min: 0, max: 12 }),
          length: fc.integer({ min: 1, max: 12 }),
          weekdaysOnly: fc.boolean(),
          aboveCents: dollars(1_000),
          action,
        })
        .map(({ length, ...rule }) => ({ ...rule, endHour: rule.startHour + length })),
      confidenceFloor: fc.record({ enabled, minimum: often(pick([80, 90, 95]), fc.integer({ min: 0, max: 100 }), 2) }),
    }),
    approvals: fc.record({ secondApproverAboveCents: fc.option(dollars(20_000)) }),
  });
}

/** The default policy with a few rules set differently, the way a person edits it. */
export function edits(): fc.Arbitrary<PolicyDraft> {
  return fc
    .tuple(drafts(), fc.uniqueArray(pick(RULE_ORDER), { minLength: 1, maxLength: 3 }))
    .map(([draft, ruleIds]) => ({
      rules: Object.fromEntries(
        RULE_ORDER.map((ruleId) => [ruleId, ruleIds.includes(ruleId) ? draft.rules[ruleId] : DEFAULT_RULES[ruleId]]),
      ) as unknown as PolicyRules,
      approvals: DEFAULT_APPROVALS,
    }));
}

export const isWaiting = (data: WorkspaceData, id: string): boolean =>
  data.evaluations[id].decision === "REVIEW" && !data.reviews[id];

/** Everything a person still has to decide, oldest first. */
export const waitingIn = (data: WorkspaceData): PurchaseRequest[] =>
  data.order.filter((id) => isWaiting(data, id)).map((id) => data.requests[id]);

/** Turns a step into a command that is valid right now, or null when there is nothing for it to do. */
function toCommand(data: WorkspaceData, item: Step): Command | null {
  const at = addMs(data.clock, item.gap);
  switch (item.kind) {
    case "submit": {
      const { itemKey } = item.want;
      const vendorId = item.otherVendor && data.vendors[item.otherVendor] ? item.otherVendor : item.want.vendorId;
      const earlier = data.order.findLast((id) => data.requests[id].itemKey === itemKey) ?? null;
      return {
        type: "submit",
        request: {
          id: nextRequestId(data),
          agentId: item.otherAgent ?? item.want.agentId,
          vendorId,
          category: item.otherCategory ?? item.want.category,
          item: `Item ${itemKey}`,
          itemKey,
          amountCents: item.amountCents,
          currency: item.currency,
          billingCycle: item.cycle,
          submittedAt: addMs(at, -item.daysLate * DAY),
          justification: item.justification,
          linkedRequestIds: [],
          renewalOf: item.claimsRenewal ? earlier : null,
          source: "history",
        },
      };
    }
    case "review": {
      const waiting = waitingIn(data);
      if (waiting.length === 0) return null;
      const { id: requestId } = waiting[item.which % waiting.length];
      const hasApproved = data.caseEvents[requestId]?.some((event) => event.by.name === item.who.name) ?? false;
      return {
        type: item.denies || hasApproved ? "deny" : "approve",
        requestId,
        reviewerId: item.who.id,
        note: "Checked with the owner.",
        at,
      };
    }
    case "policy":
      if (diffPolicies(data.policy, item.draft).length === 0) return null;
      return { type: "publishPolicy", draft: item.draft, note: "Quarterly update.", reviewerId: REVIEWERS[1].id, at };
    case "vendor": {
      // Preferably the vendor of something that is waiting: that is where a change has consequences.
      const waiting = waitingIn(data).map((request) => request.vendorId);
      const candidates = waiting.length > 0 ? waiting : Object.keys(data.vendors);
      const { id: vendorId, status: now } = data.vendors[candidates[item.which % candidates.length]];
      const status = item.status !== now ? item.status : now === "approved" ? "unknown" : "approved";
      return { type: "setVendorStatus", vendorId, status, note: "Papers checked.", reviewerId: REVIEWERS[2].id, at };
    }
    case "newcomer":
      if (data.vendors[item.vendor.id]) return null;
      return { type: "addVendor", vendor: item.vendor, reviewerId: REVIEWERS[2].id, at };
    case "note": {
      const riskNote = "References checked. No complaints found.";
      const { vendorId, riskLevel } = item;
      if (data.vendors[vendorId].riskNote === riskNote && data.vendors[vendorId].riskLevel === riskLevel) return null;
      return { type: "editVendorNote", vendorId, riskNote, riskLevel, reviewerId: REVIEWERS[0].id, at };
    }
    case "freeze": {
      // Agents are mostly at work: a frozen one is unfrozen before another is frozen.
      const waiting = waitingIn(data).map((request) => request.agentId);
      const candidates = waiting.length > 0 ? waiting : agentIds;
      const agent =
        Object.values(data.agents).find((other) => other.frozen) ?? AGENTS[candidates[item.which % candidates.length]];
      return {
        type: "setAgentFrozen",
        agentId: agent.id,
        frozen: !data.agents[agent.id].frozen,
        note: "Asked the owner to look into it.",
        reviewerId: REVIEWERS[0].id,
        at,
      };
    }
    case "export":
      return { type: "recordExport", label: "Audit log (CSV)", reviewerId: REVIEWERS[0].id, at };
  }
}

/**
 * A company that has bought everything on the list twice, so vendors and prices are known. It wants a second look at
 * anything below 85% confidence, because at the default of 70% that rule hardly ever has to speak up.
 */
export const ESTABLISHED = WANTS.flatMap((want) => [want, want]).reduce((data, want) => {
  const id = nextRequestId(data);
  const at = addMs(data.clock, 3 * DAY);
  const submitted = run(data, {
    type: "submit",
    request: request({ ...want, id, submittedAt: at, billingCycle: "monthly" }),
  });
  return submitted.evaluations[id].decision === "REVIEW" ? run(submitted, approve(id, at)) : submitted;
}, run(emptyWorkspace(), publish({ confidenceFloor: { minimum: 85 } }, OPENED)));

/** Plays a story. `watch` sees every command with the data before and after it. Every version is frozen. */
export function play(
  story: readonly Step[],
  watch: (before: WorkspaceData, command: Command, after: WorkspaceData) => void = () => {},
  opening: WorkspaceData = ESTABLISHED,
): { data: WorkspaceData; commands: Command[] } {
  const commands: Command[] = [];
  let data = opening;
  for (const item of story) {
    const command = toCommand(data, item);
    if (!command) continue;
    const after = freeze(applyCommand(data, command));
    watch(data, command, after);
    commands.push(command);
    data = after;
  }
  return { data, commands };
}

/** The live policy as an untouched draft. */
export const asDraft = ({ rules, approvals }: PolicyDraft): PolicyDraft => ({ rules, approvals });
