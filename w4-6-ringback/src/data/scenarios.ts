import { getDemoDay } from "@/lib/demo-day";
import type { DayKey, DemoShopId, Scenario, Shop } from "@/lib/types";
import { movedScenario } from "./guest";
import { NORTHLINE_SCENARIOS } from "./scenarios/northline";
import { REDCEDAR_SCENARIOS } from "./scenarios/redcedar";
import { summitScenarios } from "./scenarios/summit";
import { isCoolingSeason } from "./season";
import { demoShopFor } from "./shops";

const SCENARIOS: Readonly<Record<DemoShopId, (demoDay: DayKey) => readonly Scenario[]>> = {
  northline: () => NORTHLINE_SCENARIOS,
  summit: (demoDay) => summitScenarios(isCoolingSeason(demoDay)),
  redcedar: () => REDCEDAR_SCENARIOS,
};

const isDemoShop = (id: string): id is DemoShopId => Object.hasOwn(SCENARIOS, id);

/**
 * Scripted calls a shop can replay in the simulator, in picker order. The HVAC shop's emergency is a
 * dead furnace in winter and a dead air conditioner in summer, so the list depends on the day. The same
 * shop and season always give the same scenario objects.
 */
export function scenariosFor(shop: Shop, demoDay: DayKey = getDemoDay()): Scenario[] {
  const { id, guest } = shop;
  if (guest) {
    const scripts = SCENARIOS[demoShopFor(guest.trade)](demoDay);
    return scripts.map((scenario) => movedScenario(guest, scenario));
  }
  return isDemoShop(id) ? [...SCENARIOS[id](demoDay)] : [];
}
