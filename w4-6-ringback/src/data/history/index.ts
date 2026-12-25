import type { DemoShopId, Shop } from "@/lib/types";
import { movedHistory } from "../guest";
import { inCelsius, rewrite } from "../local";
import { demoShopFor } from "../shops";
import { NORTHLINE_HISTORY } from "./northline";
import type { ShopHistory } from "./plan";
import { REDCEDAR_HISTORY } from "./redcedar";
import { SUMMIT_HISTORY } from "./summit";

/** As written, with temperatures still to be filled in. */
const HISTORY: Readonly<Record<DemoShopId, ShopHistory>> = {
  northline: NORTHLINE_HISTORY,
  summit: SUMMIT_HISTORY,
  redcedar: REDCEDAR_HISTORY,
};

const isDemoShop = (id: string): id is DemoShopId => Object.hasOwn(HISTORY, id);

const atHome = new Map<DemoShopId, ShopHistory>();

function homeHistory(id: DemoShopId): ShopHistory {
  const known = atHome.get(id) ?? rewrite(HISTORY[id], inCelsius);
  atHome.set(id, known);
  return known;
}

/** Undefined for a shop that has no demo history. A guest shop borrows one. */
export function historyOf({ id, guest }: Shop): ShopHistory | undefined {
  if (guest) return movedHistory(guest, HISTORY[demoShopFor(guest.trade)]);
  return isDemoShop(id) ? homeHistory(id) : undefined;
}
