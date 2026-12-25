import { CATEGORY_MARKS } from "@/components/ui";
import { USES } from "@/lib/catalog";
import type { UseId, VacancySimulation } from "@/lib/types";

/** What the citywide run found for one storefront. "none" means nothing works at the asking rent. */
export type StorefrontResult = { use: UseId; fit: "strong" | "workable" } | "none";

export function resultOf({ uses, winner }: VacancySimulation): StorefrontResult {
  const best = uses.find((item) => item.use === winner);
  return best
    ? { use: best.use, fit: best.viability === "strong" ? "strong" : "workable" }
    : "none";
}

export const OPEN_SQUARE = "M-3.7 -3.7H3.7V3.7H-3.7Z";

/**
 * The drawn mark of one storefront, centered on 0,0. A hollow vermilion square before it is simulated,
 * then the shape of its best business type, or a hollow ink square when nothing works.
 */
export function StorefrontMark({ result }: { result?: StorefrontResult }) {
  if (!result) {
    return (
      <path d={OPEN_SQUARE} fill="var(--paper-raised)" stroke="var(--signal)" strokeWidth={1.8} />
    );
  }
  if (result === "none") {
    return (
      <path d={OPEN_SQUARE} fill="var(--paper-raised)" stroke="var(--ink)" strokeWidth={1.3} />
    );
  }
  return (
    <path
      d={CATEGORY_MARKS[USES[result.use].category]}
      fill={result.fit === "strong" ? "var(--signal)" : "var(--signal-soft)"}
      stroke="var(--paper-raised)"
      strokeWidth={2}
      strokeLinejoin="round"
      paintOrder="stroke"
      transform="scale(1.12)"
    />
  );
}
