import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { type AdvisoryModel, rulesProvider, withAdvisor } from "@/lib/adapters";
import { ENGINE_NAME, evaluate } from "@/lib/engine";
import type { Decision, EvaluationContext, PurchaseRequest } from "@/lib/types";
import { cases } from "../engine/cases";
import { AGENTS, context, request, VENDORS } from "../engine/support";

const ROUTINE = request();
const OVER_LIMIT = request({ amountCents: 7_200_00 });
const BLOCKED = request({ vendorId: "leadmoor" });

const advisor = (advise: AdvisoryModel["advise"]): AdvisoryModel => ({ name: "Second reader", advise });
const answering = (answer: unknown) => advisor(async () => answer);
const STRICTNESS: Record<Decision, number> = { APPROVE: 0, REVIEW: 1, DENY: 2 };

/** What the rules say, and what comes out with an advisor on top. */
async function both(
  model: AdvisoryModel,
  item: PurchaseRequest = ROUTINE,
  ctx: EvaluationContext = context(),
  signal?: AbortSignal,
) {
  return {
    rules: evaluate(item, ctx),
    result: await withAdvisor(model, { timeoutMs: 20 }).evaluate(item, ctx, signal),
  };
}

describe("rulesProvider", () => {
  it("is the rules, behind the same interface as any other provider", async () => {
    expect(rulesProvider.name).toBe(ENGINE_NAME);
    const ctx = context();
    await expect(rulesProvider.evaluate(ROUTINE, ctx)).resolves.toEqual(evaluate(ROUTINE, ctx));
  });
});

describe("withAdvisor", () => {
  it("asks about a purchase the rules would approve, with what a reader needs to judge it", async () => {
    const advise = vi.fn(async () => ({ decision: "APPROVE", reason: "Routine." }));
    const { rules, result } = await both(advisor(advise));
    expect(advise).toHaveBeenCalledExactlyOnceWith(
      { request: ROUTINE, agent: AGENTS["dev-infra"], vendor: VENDORS.datadog, evaluation: rules },
      expect.any(AbortSignal),
    );
    expect(result).toEqual({ ...rules, provider: `${ENGINE_NAME} with Second reader` });
  });

  it("needs no options", async () => {
    const provider = withAdvisor(answering({ decision: "APPROVE", reason: "Routine." }));
    await expect(provider.evaluate(ROUTINE, context())).resolves.toMatchObject({ provider: provider.name });
  });

  it("does not ask when the rules already stop the purchase", async () => {
    const advise = vi.fn();
    for (const item of [OVER_LIMIT, BLOCKED]) {
      const { rules, result } = await both(advisor(advise), item);
      expect(result).toEqual(rules);
    }
    expect(advise).not.toHaveBeenCalled();
  });

  it("holds an approval for a person when the advisor has doubts", async () => {
    const { rules, result } = await both(
      answering({ decision: "REVIEW", reason: "The host count doubled since November" }),
    );
    expect(result).toMatchObject({
      decision: "REVIEW",
      headline: "A second opinion asked for a person",
      provider: `${ENGINE_NAME} with Second reader`,
    });
    expect(result.reasons).toEqual([
      "Second reader wants a person to look: The host count doubled since November.",
      ...rules.reasons,
    ]);
    expect(result.checks).toEqual(rules.checks);
    expect(result.triggered).toEqual([]);
    expect(result.risk).toBeGreaterThan(0);
    expect(result.confidence).toBeLessThan(rules.confidence);
    expect(result.confidenceLedger.reduce((total, line) => total + line.points, 100)).toBe(result.confidence);
    expect(result.confidenceLedger.map((line) => line.id)).toEqual(["second-opinion"]);
  });

  it("never denies on the advisor's word alone", async () => {
    const { result } = await both(answering({ decision: "DENY", reason: "Do not buy this." }));
    expect(result.decision).toBe("REVIEW");
  });

  it.each([
    ["nothing", undefined],
    ["text", "APPROVE"],
    ["no reason", { decision: "REVIEW" }],
    ["an empty reason", { decision: "REVIEW", reason: "  " }],
    ["an unknown decision", { decision: "MAYBE", reason: "Hard to say." }],
    ["an essay", { decision: "REVIEW", reason: "x".repeat(2_000) }],
  ])("lets the rules decide alone when the answer is %s", async (_, answer) => {
    const { rules, result } = await both(answering(answer));
    expect(result).toEqual({
      ...rules,
      reasons: [...rules.reasons, "Second reader gave an answer that could not be read, so the rules decided alone."],
      provider: `${ENGINE_NAME} without Second reader`,
    });
  });

  it.each([
    ["rejects", async () => Promise.reject(new Error("503 from the model host"))],
    [
      "throws",
      () => {
        throw new Error("no such model");
      },
    ],
  ])("lets the rules decide alone when the advisor %s, without repeating the error", async (_, advise) => {
    const { rules, result } = await both(advisor(advise));
    expect(result.decision).toBe("APPROVE");
    expect(result.reasons).toEqual([
      ...rules.reasons,
      "Second reader could not be reached, so the rules decided alone.",
    ]);
  });

  it("stops waiting for an advisor that never answers, even if it ignores the signal", async () => {
    let given: AbortSignal | undefined;
    const { rules, result } = await both(
      advisor((_, signal) => {
        given = signal;
        return new Promise(() => {});
      }),
    );
    expect(result.decision).toBe("APPROVE");
    expect(result.reasons).toEqual([
      ...rules.reasons,
      "Second reader did not answer in time, so the rules decided alone.",
    ]);
    expect(given?.aborted).toBe(true);
  });

  it("falls back to the rules when the caller calls it off, before or during the question", async () => {
    const cancelled = "The question to Second reader was called off, so the rules decided alone.";
    const before = await both(
      answering({ decision: "REVIEW", reason: "Late." }),
      ROUTINE,
      context(),
      AbortSignal.abort(),
    );
    expect(before.result).toMatchObject({ decision: "APPROVE", reasons: [...before.rules.reasons, cancelled] });

    const controller = new AbortController();
    const during = await both(
      advisor(() => {
        controller.abort();
        return new Promise(() => {});
      }),
      ROUTINE,
      context(),
      controller.signal,
    );
    expect(during.result).toMatchObject({ decision: "APPROVE", reasons: [...during.rules.reasons, cancelled] });
  });

  it("can only make a decision stricter, whatever the advisor answers", async () => {
    const answers = fc.oneof(
      fc.anything(),
      fc.record({ decision: fc.constantFrom("APPROVE", "REVIEW", "DENY"), reason: fc.string() }),
    );
    await fc.assert(
      fc.asyncProperty(answers, fc.constantFrom(ROUTINE, OVER_LIMIT, BLOCKED), async (answer, item) => {
        const { rules, result } = await both(answering(answer), item);
        expect(STRICTNESS[result.decision]).toBeGreaterThanOrEqual(STRICTNESS[rules.decision]);
        expect(result.decision === "DENY").toBe(rules.decision === "DENY");
        expect(result.checks).toEqual(rules.checks);
        expect(result.confidenceLedger.reduce((total, line) => total + line.points, 100)).toBe(result.confidence);
      }),
      cases(200),
    );
  });
});
