import { getDemoDay } from "@/lib/demo-day";
import type { DayKey, Scenario, Shop } from "@/lib/types";
import { NORTHLINE_SCENARIOS } from "./scenarios/northline";
import { REDCEDAR_SCENARIOS } from "./scenarios/redcedar";
import { summitScenarios } from "./scenarios/summit";
import { isCoolingSeason } from "./season";

/**
 * Scripted calls a shop can replay in the simulator, in picker order. The HVAC shop's emergency is a
 * dead furnace in winter and a dead air conditioner in summer, so the list depends on the day.
 */
export function scenariosFor(shop: Shop, demoDay: DayKey = getDemoDay()): Scenario[] {
  switch (shop.id) {
    case "northline":
      return [...NORTHLINE_SCENARIOS];
    case "summit":
      return [...summitScenarios(isCoolingSeason(demoDay))];
    case "redcedar":
      return [...REDCEDAR_SCENARIOS];
    default:
      return [];
  }
}
