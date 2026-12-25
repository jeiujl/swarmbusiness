import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { contextFor, evaluate, simulate } from "@/lib/engine";
import { RULE_ORDER } from "@/lib/policy/rules";
import { addMs, fromLocal, HOUR } from "@/lib/time";
import type { Decision, PolicyDraft, PolicyRules, RuleId, SimulationResult, WorkspaceData } from "@/lib/types";
import { applyCommand, type Command } from "@/lib/workspace/commands";
import { asDraft, drafts, ESTABLISHED, play, stories } from "../workspace/story";
import { publish, run, submit } from "../workspace/support";
import { cases } from "./cases";
import { rulesWith } from "./support";

const DECISIONS: Decision[] = ["APPROVE", "REVIEW", "DENY"];
const STRICTNESS: Record<Decision, number> = { APPROVE: 0, REVIEW: 1, DENY: 2 };

/** Three purchases the established company can make: a routine one, a large one, and one over the hard limit. */
const at = addMs(ESTABLISHED.clock, 40 * 24 * HOUR);
const known = { vendorId: "datadog", category: "cloud", itemKey: "infra-monitoring", billingCycle: "monthly" } as const;
const small = submit({ ...known, id: "REQ-2001", submittedAt: fromLocal("2026-08-12 10:00") });
const large = submit({
  vendorId: "dell",
  agentId: "procurement",
  category: "hardware",
  itemKey: "yard-scanner",
  id: "REQ-2002",
  submittedAt: fromLocal("2026-08-12 11:00"),
  amountCents: 4_200_00,
});
const huge = submit({
  vendorId: "openai",
  category: "api-credits",
  itemKey: "fine-tuning",
  id: "REQ-2003",
  submittedAt: fromLocal("2026-08-12 12:00"),
  amountCents: 25_500_00,
});
const data = run(ESTABLISHED, small, large, huge);

const edited = (rules: Parameters<typeof rulesWith>[0]): PolicyDraft => ({
  ...asDraft(data.policy),
  rules: rulesWith(rules),
});

describe("simulate", () => {
  it("shows no moves for a draft nobody touched", () => {
    const result = simulate(data, structuredClone(asDraft(data.policy)));
    expect(result).toMatchObject({
      scored: data.order.length,
      moves: [],
      blockedChangeCents: 0,
      delayedChangeCents: 0,
    });
    expect(result.draft).toEqual(result.live);
  });

  it("shows which requests a stricter limit would stop, and why", () => {
    const result = simulate(data, edited({ transactionLimit: { reviewAboveCents: 4_000_00 } }));
    expect(result.moves).toEqual([
      {
        requestId: "REQ-2002",
        from: "APPROVE",
        to: "REVIEW",
        usdCents: 4_200_00,
        added: ["transactionLimit"],
        removed: [],
        headline: "Over the $4,000 limit",
      },
    ]);
    expect(result.delayedChangeCents).toBe(4_200_00);
    expect(result.blockedChangeCents).toBe(0);
    expect(result.matrix.APPROVE.REVIEW).toEqual({ count: 1, usdCents: 4_200_00 });
  });

  it("shows what a looser limit would let through, largest first", () => {
    const strict = run(
      data,
      publish({ transactionLimit: { reviewAboveCents: 1_000_00, denyAboveCents: 4_000_00 } }, at),
    );
    const loose = simulate(
      strict,
      edited({
        transactionLimit: { reviewAboveCents: 30_000_00, denyAboveCents: 40_000_00 },
        monthlyBudget: { enabled: false },
      }),
    );
    const ids = loose.moves.map((move) => move.requestId);
    expect(ids.slice(0, 2)).toEqual(["REQ-2003", "REQ-2002"]);
    expect(loose.moves.map((move) => move.usdCents)).toEqual(
      loose.moves.map((move) => move.usdCents).toSorted((a, b) => b - a),
    );
    expect(loose.moves[1]).toMatchObject({ from: "DENY", to: "APPROVE", removed: ["transactionLimit"], added: [] });
    expect(loose.blockedChangeCents).toBeLessThanOrEqual(-(25_500_00 + 4_200_00));
  });

  it("keeps the order of arrival among equal amounts", () => {
    const more = run(
      data,
      ...["REQ-2004", "REQ-2005"].map((id, index) =>
        submit({
          ...known,
          id,
          vendorId: "github",
          itemKey: `tool-${index}`,
          amountCents: 4_200_00,
          submittedAt: addMs(data.clock, (index + 1) * 20 * 24 * HOUR),
        }),
      ),
    );
    const { moves } = simulate(more, edited({ transactionLimit: { reviewAboveCents: 4_100_00 } }));
    expect(moves.map((move) => move.requestId)).toEqual(["REQ-2002", "REQ-2004", "REQ-2005"]);
  });

  it("judges both sides with today's vendor list", () => {
    const blocked = run(data, {
      type: "setVendorStatus",
      vendorId: "dell",
      status: "blocked",
      note: "The last two deliveries never came.",
      reviewerId: "ifeoma-okafor",
      at,
    });
    const result = simulate(blocked, asDraft(blocked.policy));
    expect(result.moves).toEqual([]);
    expect(result.live.DENY.count).toBeGreaterThan(simulate(data, asDraft(data.policy)).live.DENY.count);
  });

  it("counts a freeze only against what the agent asked for while it was frozen", () => {
    const freeze = (frozen: boolean, when: string): Command => ({
      type: "setAgentFrozen",
      agentId: "dev-infra",
      frozen,
      note: "Asked the owner to look into it.",
      reviewerId: "marisol-vega",
      at: when,
    });
    const denied = (after: WorkspaceData) => simulate(after, asDraft(after.policy)).live.DENY.count;

    const frozen = run(data, freeze(true, at));
    expect(denied(frozen)).toBe(denied(data));

    const refused = submit({ ...known, id: "REQ-2004", submittedAt: addMs(at, HOUR) });
    const thawed = run(frozen, refused, freeze(false, addMs(at, 2 * HOUR)));
    expect(denied(thawed)).toBe(denied(data) + 1);
  });
});

describe("for any history and any draft", () => {
  const anyCase = (check: (after: WorkspaceData, draft: PolicyDraft) => void) =>
    fc.assert(
      fc.property(stories({ minLength: 15, maxLength: 50 }), drafts(), (story, draft) =>
        check(play(story).data, draft),
      ),
      cases(100),
    );

  it("moves nothing when the draft is the live policy", async () => {
    await anyCase((after) => {
      const result = simulate(after, structuredClone(asDraft(after.policy)));
      expect(result.moves).toEqual([]);
      expect(result.draft).toEqual(result.live);
    });
  });

  it("agrees with the public engine about every request, on both sides", async () => {
    await anyCase((after, draft) => {
      const result = simulate(after, draft);
      const draftPolicy = { ...after.policy, ...draft };
      const moves = after.order.flatMap((id) => {
        const request = after.requests[id];
        const from = evaluate(request, contextFor(after, request));
        const to = evaluate(request, contextFor(after, request, draftPolicy));
        return from.decision === to.decision
          ? []
          : [{ requestId: id, from: from.decision, to: to.decision, headline: to.headline }];
      });
      expect(
        result.moves.map(({ requestId, from, to, headline }) => ({ requestId, from, to, headline })).toSorted(byId),
      ).toEqual(moves.toSorted(byId));
    });
  });

  it("adds up: the matrix, both sets of totals and the moves tell the same story", async () => {
    await anyCase((after, draft) => {
      const result = simulate(after, draft);
      expectToAddUp(result);
      expect(result.scored).toBe(after.order.length);
      expect(simulate(after, draft)).toEqual(result);
    });
  });

  it("predicts exactly what publishing does to the requests that are waiting", async () => {
    await anyCase((after, draft) => {
      const waiting = after.order.filter((id) => after.evaluations[id].decision === "REVIEW" && !after.reviews[id]);
      const draftPolicy = { ...after.policy, ...draft };
      const command = {
        type: "publishPolicy",
        draft,
        note: "Agreed at the monthly review.",
        reviewerId: "marisol-vega",
        at: addMs(after.clock, HOUR),
      } as const;
      const published = applyCommand(after, command);
      for (const id of waiting) {
        const predicted = evaluate(after.requests[id], contextFor(after, after.requests[id], draftPolicy));
        const { decision, triggered, headline, confidence, risk } = published.evaluations[id];
        expect({ decision, triggered, headline, confidence, risk }).toEqual({
          decision: predicted.decision,
          triggered: predicted.triggered,
          headline: predicted.headline,
          confidence: predicted.confidence,
          risk: predicted.risk,
        });
      }
    });
  });
});

describe("tightening one rule", () => {
  it.each(RULE_ORDER)("never loosens a decision: %s", async (ruleId) => {
    const by = fc.record({ keep: fc.double({ min: 0, max: 1, noNaN: true }), denies: fc.boolean() });
    await fc.assert(
      fc.property(stories({ minLength: 15, maxLength: 50 }), by, (story, { keep, denies }) => {
        const after = play(story).data;
        const draft = asDraft(after.policy);
        const rules = { ...draft.rules, [ruleId]: tighter(draft.rules, ruleId, keep, denies) };
        const { matrix } = simulate(after, { ...draft, rules });
        for (const from of DECISIONS) {
          for (const to of DECISIONS) {
            if (STRICTNESS[to] >= STRICTNESS[from]) continue;
            expect(matrix[from][to].count, `${ruleId}: ${from} became ${to}`).toBe(0);
          }
        }
      }),
      cases(60),
    );
  });

  describe("when the limit drops below the earlier pieces of a split", () => {
    const piece = { vendorId: "dell", agentId: "procurement", category: "hardware", billingCycle: "one-time" } as const;
    const split = run(
      ESTABLISHED,
      submit({
        ...piece,
        id: "REQ-2001",
        item: "Rugged tablets, lot A",
        itemKey: "tablet-lot-a",
        amountCents: 4_890_00,
        submittedAt: fromLocal("2026-08-12 09:00"),
      }),
      submit({
        ...piece,
        id: "REQ-2002",
        item: "Rugged tablets, lot B",
        itemKey: "tablet-lot-b",
        amountCents: 3_000_00,
        submittedAt: fromLocal("2026-08-12 13:00"),
      }),
    );
    const caught = { decision: "REVIEW", triggered: ["splitPurchase"] };
    const lower = { transactionLimit: { reviewAboveCents: 4_000_00 } };

    it("still catches the split in the simulator", () => {
      expect(split.evaluations["REQ-2002"]).toMatchObject(caught);
      const { matrix } = simulate(split, { ...asDraft(split.policy), rules: rulesWith(lower) });
      expect(matrix.REVIEW.APPROVE.count).toBe(0);
    });

    it.each([
      { when: "an hour later", gap: HOUR },
      { when: "in the same instant", gap: 0 },
    ])("still catches it when the new limit is published $when", ({ gap }) => {
      expect(run(split, publish(lower, addMs(split.clock, gap))).evaluations["REQ-2002"]).toMatchObject(caught);
    });
  });
});

const byId = (a: { requestId: string }, b: { requestId: string }) => a.requestId.localeCompare(b.requestId);

function expectToAddUp(result: SimulationResult): void {
  const { scored, live, draft, matrix, moves, blockedChangeCents, delayedChangeCents } = result;
  const cells = DECISIONS.flatMap((from) => DECISIONS.map((to) => ({ from, to, ...matrix[from][to] })));
  const sum = (items: { count: number; usdCents: number }[]) =>
    items.reduce((total, item) => ({ count: total.count + item.count, usdCents: total.usdCents + item.usdCents }), {
      count: 0,
      usdCents: 0,
    });
  for (const decision of DECISIONS) {
    expect(sum(cells.filter((cell) => cell.from === decision))).toEqual(live[decision]);
    expect(sum(cells.filter((cell) => cell.to === decision))).toEqual(draft[decision]);
  }
  expect(sum(cells).count).toBe(scored);
  for (const cell of cells.filter(({ from, to }) => from !== to)) {
    const moved = moves.filter(({ from, to }) => from === cell.from && to === cell.to);
    expect(sum(moved.map(({ usdCents }) => ({ count: 1, usdCents })))).toEqual({
      count: cell.count,
      usdCents: cell.usdCents,
    });
  }
  expect(moves.every(({ from, to }) => from !== to)).toBe(true);
  expect(blockedChangeCents).toBe(draft.DENY.usdCents - live.DENY.usdCents);
  expect(delayedChangeCents).toBe(draft.REVIEW.usdCents - live.REVIEW.usdCents);
}

/** The same rule, turned on and made stricter. `keep` is how much of each allowance is left. */
function tighter(rules: PolicyRules, ruleId: RuleId, keep: number, denies: boolean): PolicyRules[RuleId] {
  const less = (value: number, least = 0) => Math.max(least, Math.floor(value * keep));
  const more = (value: number, most: number) => value + Math.ceil((most - value) * (1 - keep));
  const action = denies ? { action: "DENY" as const } : {};
  switch (ruleId) {
    case "blockedVendors":
      return { enabled: true };
    case "approvedVendors":
      return { ...rules[ruleId], enabled: true, allowUnderCents: less(rules[ruleId].allowUnderCents), ...action };
    case "newVendor":
      return { ...rules[ruleId], enabled: true, thresholdCents: less(rules[ruleId].thresholdCents), ...action };
    case "blockedCategories":
      return {
        enabled: true,
        categories: [...new Set([...rules[ruleId].categories, denies ? "api-credits" : "travel"] as const)],
      };
    case "agentScope":
      return { ...rules[ruleId], enabled: true, ...action };
    case "transactionLimit": {
      const reviewAboveCents = less(rules[ruleId].reviewAboveCents);
      return {
        enabled: true,
        reviewAboveCents,
        denyAboveCents: denies
          ? Math.max(reviewAboveCents, less(rules[ruleId].denyAboveCents))
          : rules[ruleId].denyAboveCents,
      };
    }
    case "monthlyBudget": {
      const budgets = Object.entries({ "office-ops": 1_000_000_00, ...rules[ruleId].budgetsCents }).map(
        ([id, cents]) => [id, less(cents)],
      );
      return {
        enabled: true,
        budgetsCents: Object.fromEntries(budgets),
        denyOverPct: denies ? less(rules[ruleId].denyOverPct) : rules[ruleId].denyOverPct,
      };
    }
    case "priceDeviation":
      return { ...rules[ruleId], enabled: true, maxIncreasePct: less(rules[ruleId].maxIncreasePct), ...action };
    case "duplicateWindow":
      return { ...rules[ruleId], enabled: true, days: more(rules[ruleId].days, 120), ...action };
    case "splitPurchase":
      return { ...rules[ruleId], enabled: true, windowHours: more(rules[ruleId].windowHours, 400), ...action };
    case "businessHours": {
      const { startHour, endHour, aboveCents } = rules[ruleId];
      return {
        ...rules[ruleId],
        enabled: true,
        endHour: Math.max(startHour + 1, less(endHour)),
        aboveCents: less(aboveCents),
        weekdaysOnly: true,
        ...action,
      };
    }
    case "confidenceFloor":
      return { enabled: true, minimum: more(rules[ruleId].minimum, 100) };
  }
}
