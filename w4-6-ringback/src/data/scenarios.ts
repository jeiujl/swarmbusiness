import type { Scenario, Shop } from "@/lib/types";

/** Scripted calls a shop can replay in the simulator, in picker order. */
export function scenariosFor(shop: Shop): Scenario[] {
  void shop;
  return [];
}
