import { describe, expect, it } from "vitest";
import { COMPANY } from "@/lib/data/company";
import { contextFor, evaluate, evaluateRecorded } from "@/lib/engine";
import { addMs, DAY } from "@/lib/time";
import type { Decision, Evaluation, PurchaseRequest, Review, RuleCheck, WorkspaceData } from "@/lib/types";
import { AGENTS, daysAgo, MARISOL, NOW, policyWith, request, REVIEWERS, VENDORS } from "./support";

/** A workspace put together by hand, so these tests do not depend on the commands. */
function workspace(
  items: { request: PurchaseRequest; decision: Decision; evaluatedAt?: string; review?: Review }[],
): WorkspaceData {
  const policy = policyWith();
  return {
    company: COMPANY,
    reviewers: REVIEWERS,
    agents: AGENTS,
    vendors: VENDORS,
    requests: Object.fromEntries(items.map((item) => [item.request.id, item.request])),
    order: items.map((item) => item.request.id),
    evaluations: Object.fromEntries(
      items.map((item) => [
        item.request.id,
        {
          decision: item.decision,
          checks: [] as RuleCheck[],
          evaluatedAt: item.evaluatedAt ?? item.request.submittedAt,
        } as Evaluation,
      ]),
    ),
    reviews: Object.fromEntries(items.flatMap((item) => (item.review ? [[item.request.id, item.review]] : []))),
    caseEvents: {},
    policy,
    policyHistory: [policy],
    audit: [],
    clock: NOW,
  };
}

const review = (requestId: string, verdict: Review["verdict"], at: string): Review => ({
  requestId,
  verdict,
  reviewer: MARISOL,
  note: "Checked with the owner.",
  at,
});

describe("the state of an earlier request", () => {
  const stateOf = (decision: Decision, extra: { evaluatedAt?: string; review?: (id: string) => Review } = {}) => {
    const earlier = request({ submittedAt: daysAgo(5) });
    const data = workspace([
      { request: earlier, decision, evaluatedAt: extra.evaluatedAt, review: extra.review?.(earlier.id) },
    ]);
    const [entry] = contextFor(data, request()).history;
    return entry;
  };

  it("follows the recorded decision when nobody has reviewed it", () => {
    expect(stateOf("APPROVE")).toMatchObject({ state: "purchased", review: null });
    expect(stateOf("REVIEW")).toMatchObject({ state: "waiting", review: null });
    expect(stateOf("DENY")).toMatchObject({ state: "denied", review: null });
  });

  it("follows a person's verdict once it was given", () => {
    expect(stateOf("REVIEW", { review: (id) => review(id, "APPROVED", NOW) })).toMatchObject({
      state: "purchased",
      review: { verdict: "APPROVED" },
    });
    expect(stateOf("REVIEW", { review: (id) => review(id, "DENIED", daysAgo(1)) })).toMatchObject({
      state: "denied",
      review: { verdict: "DENIED" },
    });
  });

  it("was still waiting before the verdict", () => {
    expect(stateOf("REVIEW", { review: (id) => review(id, "APPROVED", addMs(NOW, 1)) })).toMatchObject({
      state: "waiting",
      review: null,
    });
  });

  it("was still waiting before a later re-score settled it", () => {
    expect(stateOf("APPROVE", { evaluatedAt: addMs(NOW, 1) }).state).toBe("waiting");
    expect(stateOf("APPROVE", { evaluatedAt: NOW }).state).toBe("purchased");
  });
});

describe("the context for a request", () => {
  const first = request({ submittedAt: daysAgo(9) });
  const second = request({ submittedAt: daysAgo(6) });
  const third = request({ submittedAt: daysAgo(3) });
  const data = workspace([first, second, third].map((item) => ({ request: item, decision: "APPROVE" as const })));

  it("holds the earlier requests, oldest first, and never the request itself", () => {
    const ids = (item: PurchaseRequest) => contextFor(data, item).history.map((entry) => entry.request.id);
    expect(ids(first)).toEqual([]);
    expect(ids(third)).toEqual([first.id, second.id]);
    expect(ids(request())).toEqual([first.id, second.id, third.id]);
  });

  it("leaves out anything submitted after a backdated request", () => {
    const late = request({ submittedAt: addMs(daysAgo(6), DAY) });
    expect(contextFor(data, late).history.map((entry) => entry.request.id)).toEqual([first.id, second.id]);
  });

  it("has the agent as it was when it asked, whether or not it is frozen now", () => {
    const frozen = { ...data, agents: { ...AGENTS, "dev-infra": { ...AGENTS["dev-infra"], frozen: true } } };
    expect(contextFor(frozen, third).agents["dev-infra"].frozen).toBe(false);
    expect(contextFor(frozen, request()).agents["dev-infra"].frozen).toBe(true);
  });

  it("leaves it to the engine to refuse an agent it does not know", () => {
    const stray = request({ agentId: "nobody" });
    expect(() => evaluate(stray, contextFor(data, stray))).toThrow(/there is no agent "nobody"/);
  });

  it("gives the same score as going through the workspace's own index", () => {
    for (const item of [first, third, request()]) {
      expect(evaluateRecorded(data, item)).toEqual(evaluate(item, contextFor(data, item)));
    }
  });

  it("uses the live policy unless given another", () => {
    const other = { ...policyWith(), version: 9 };
    expect(contextFor(data, third).policy.version).toBe(3);
    expect(contextFor(data, third, other).policy.version).toBe(9);
    expect(evaluate(third, contextFor(data, third, other)).policyVersion).toBe(9);
  });
});
