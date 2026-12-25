import { ENGINE_NAME, evaluate } from "@/lib/engine";
import type { Evaluation, EvaluationContext, PurchaseRequest } from "@/lib/types";

/** Anything that can decide on a purchase. The rules are one; `withAdvisor` builds another on top of them. */
export interface DecisionProvider {
  readonly name: string;
  evaluate(request: PurchaseRequest, ctx: EvaluationContext, signal?: AbortSignal): Promise<Evaluation>;
}

/** The rules on their own. They answer at once, so there is nothing to call off. */
export const rulesProvider: DecisionProvider = {
  name: ENGINE_NAME,
  async evaluate(request, ctx) {
    return evaluate(request, ctx);
  },
};
