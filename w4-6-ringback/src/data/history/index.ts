import { offerSlots, type SlotOffer } from "@/lib/engine";
import type { LocalIso, Shop, ShopId, ShopSettings } from "@/lib/types";
import { NORTHLINE_HISTORY } from "./northline";
import { storyOn, type RecoveredPlan, type ShopHistory } from "./plan";
import { REDCEDAR_HISTORY } from "./redcedar";
import { SUMMIT_HISTORY } from "./summit";

const HISTORY: Readonly<Record<ShopId, ShopHistory>> = {
  northline: NORTHLINE_HISTORY,
  summit: SUMMIT_HISTORY,
  redcedar: REDCEDAR_HISTORY,
};

/** Undefined for a shop that has no demo month. */
export function historyOf(shopId: ShopId): ShopHistory | undefined {
  return Object.hasOwn(HISTORY, shopId) ? HISTORY[shopId] : undefined;
}

/**
 * The two arrival times this caller was given. Worked out as if the board were empty: the plan already
 * says who took the visit, and its rows are placed so that nobody is ever needed in two places.
 */
export function timesOffered(
  plan: RecoveredPlan,
  shop: Shop,
  settings: Pick<ShopSettings, "hours">,
  calledAt: LocalIso,
): [SlotOffer, SlotOffer] {
  return offerSlots({
    shop,
    settings,
    jobs: [],
    urgency: plan.urgency,
    issueId: storyOn(plan, calledAt).issue,
    calledAt,
  });
}
