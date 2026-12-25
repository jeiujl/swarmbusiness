import type { ShopId } from "@/lib/types";
import { NORTHLINE_HISTORY } from "./northline";
import type { ShopHistory } from "./plan";
import { REDCEDAR_HISTORY } from "./redcedar";
import { SUMMIT_HISTORY } from "./summit";

const HISTORY: Readonly<Record<ShopId, ShopHistory>> = {
  northline: NORTHLINE_HISTORY,
  summit: SUMMIT_HISTORY,
  redcedar: REDCEDAR_HISTORY,
};

/** Undefined for a shop that has no demo history. */
export function historyOf(shopId: ShopId): ShopHistory | undefined {
  return Object.hasOwn(HISTORY, shopId) ? HISTORY[shopId] : undefined;
}
