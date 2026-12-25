import { z } from "zod";
import { ENGINE_NAME, evaluate } from "@/lib/engine";
import type { Agent, ConfidenceLine, Evaluation, PurchaseRequest, Vendor } from "@/lib/types";
import type { DecisionProvider } from "./decisions";

/** What the advisor gets to read. */
export interface AdvisoryBrief {
  request: PurchaseRequest;
  agent: Agent;
  vendor: Vendor;
  /** What the rules found. Always an APPROVE: the advisor is not asked about anything else. */
  evaluation: Evaluation;
}

/** A second reader, such as a language model. Its answer is untrusted: it is checked against `Opinion` before use. */
export interface AdvisoryModel {
  readonly name: string;
  /** Resolves to `{ decision: "APPROVE" | "REVIEW" | "DENY", reason: string }`, the reason in one short sentence. */
  advise(brief: AdvisoryBrief, signal: AbortSignal): Promise<unknown>;
}

export interface AdvisorOptions {
  /** How long a purchase may wait for the second opinion. */
  timeoutMs?: number;
}

const Opinion = z.object({
  decision: z.enum(["APPROVE", "REVIEW", "DENY"]),
  reason: z.string().trim().min(1).max(300),
});

/** A doubt weighs as much as evidence that is too thin to approve on. */
const DOUBT_RISK = 15;
const DOUBT: ConfidenceLine = { id: "second-opinion", ruleId: null, label: "Second opinion asked for a person", points: -20 };

/**
 * The rules, plus a second opinion on every purchase they would approve. The advisor can only hold a purchase for a
 * person. It cannot approve what the rules stopped, and it cannot deny: an answer of DENY counts as a doubt. When it
 * fails in any way the rules decide alone, and the evaluation says so.
 */
export function withAdvisor(advisor: AdvisoryModel, { timeoutMs = 4_000 }: AdvisorOptions = {}): DecisionProvider {
  const name = `${ENGINE_NAME} with ${advisor.name}`;
  return {
    name,
    async evaluate(request, ctx, signal) {
      const evaluation = evaluate(request, ctx);
      if (evaluation.decision !== "APPROVE") return evaluation;

      const brief = { request, agent: ctx.agents[request.agentId], vendor: ctx.vendors[request.vendorId], evaluation };
      const timeout = AbortSignal.timeout(timeoutMs);
      const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
      try {
        const answer = await Promise.race([ask(advisor, brief, stop), rejectOnAbort(stop)]);
        const { decision, reason } = Opinion.parse(answer);
        return { ...(decision === "APPROVE" ? evaluation : hold(evaluation, advisor, reason)), provider: name };
      } catch (error) {
        const problem = signal?.aborted
          ? `The question to ${advisor.name} was called off`
          : `${advisor.name} ${timeout.aborted ? "did not answer in time" : describe(error)}`;
        return {
          ...evaluation,
          reasons: [...evaluation.reasons, `${problem}, so the rules decided alone.`],
          provider: `${ENGINE_NAME} without ${advisor.name}`,
        };
      }
    },
  };
}

/** Async, so that an advisor that throws straight away fails like any other. */
async function ask(advisor: AdvisoryModel, brief: AdvisoryBrief, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted();
  return advisor.advise(brief, signal);
}

/** Ends the wait even when the advisor ignores its signal. */
function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    if (signal.aborted) reject(signal.reason);
    else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

/** The details of a failure stay out of the record: they are about the advisor, not about the purchase. */
const describe = (error: unknown): string =>
  error instanceof z.ZodError ? "gave an answer that could not be read" : "could not be reached";

function hold(evaluation: Evaluation, advisor: AdvisoryModel, reason: string): Evaluation {
  // The point kept back for what the rules cannot see only stands when nothing else was deducted.
  const confidenceLedger = [...evaluation.confidenceLedger.filter((line) => line.id !== "never-certain"), DOUBT];
  const sentence = /[.!?]$/.test(reason) ? reason : `${reason}.`;
  return {
    ...evaluation,
    decision: "REVIEW",
    risk: DOUBT_RISK,
    confidence: confidenceLedger.reduce((total, line) => total + line.points, 100),
    confidenceLedger,
    headline: "A second opinion asked for a person",
    reasons: [`${advisor.name} wants a person to look: ${sentence}`, ...evaluation.reasons],
  };
}
