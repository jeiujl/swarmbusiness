import type { Business, UseId } from "../types";
import type { Assumptions } from "./assumptions";

/** Annual sales one business can handle, from its size and format. */
export function businessCapacity(business: Business, assumptions: Assumptions): number {
  const bySize = assumptions.categories[business.category].capacity[business.sizeTier];
  const format = business.segment ? assumptions.segmentCapacity[business.segment] : 1;
  return bySize * format;
}

/** How directly an existing business competes with a business type. 1 is head to head, 0 not at all. */
export function competitionWith(
  { assumptions }: { assumptions: Assumptions },
  use: UseId,
  business: Business,
): number {
  const { competesWith, defaultCompetition } = assumptions.uses[use];
  return business.segment ? (competesWith[business.segment] ?? 0) : defaultCompetition;
}
