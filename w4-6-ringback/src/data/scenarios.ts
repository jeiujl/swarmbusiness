import { getDemoDay } from "@/lib/demo-day";
import type { DayKey, DemoShopId, Scenario, Shop } from "@/lib/types";
import { movedScenario } from "./guest";
import { inCelsius, rewrite } from "./local";
import { NORTHLINE_SCENARIOS } from "./scenarios/northline";
import { REDCEDAR_SCENARIOS } from "./scenarios/redcedar";
import { summitScenarios } from "./scenarios/summit";
import { isCoolingSeason } from "./season";
import { demoShopFor } from "./shops";

/** Scripts by the shop that wrote them. The season is the one where the shop asking for them works. */
const SCENARIOS: Readonly<Record<DemoShopId, (cooling: boolean) => readonly Scenario[]>> = {
  northline: () => NORTHLINE_SCENARIOS,
  summit: summitScenarios,
  redcedar: () => REDCEDAR_SCENARIOS,
};

const atHome = new WeakMap<Scenario, Scenario>();

/** A demo shop's own script, with the temperatures filled in. */
function homeScenario(scenario: Scenario): Scenario {
  const known = atHome.get(scenario) ?? rewrite(scenario, inCelsius);
  atHome.set(scenario, known);
  return known;
}

const isDemoShop = (id: string): id is DemoShopId => Object.hasOwn(SCENARIOS, id);

/**
 * Scripted calls a shop can replay in the simulator, in picker order. The HVAC shop's emergency is a
 * dead furnace in winter and a dead air conditioner in summer, so the list depends on the day. The same
 * shop and season always give the same scenario objects.
 */
export function scenariosFor(shop: Shop, demoDay: DayKey = getDemoDay()): Scenario[] {
  const { id, guest, region } = shop;
  const cooling = isCoolingSeason(demoDay, region);
  if (guest) {
    const scripts = SCENARIOS[demoShopFor(guest.trade)](cooling);
    return scripts.map((scenario) => movedScenario(guest, scenario));
  }
  return isDemoShop(id) ? SCENARIOS[id](cooling).map(homeScenario) : [];
}
