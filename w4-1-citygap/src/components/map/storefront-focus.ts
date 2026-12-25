"use client";

import { useMemo } from "react";
import { competitionWith, type CityModel } from "@/lib/engine";
import { METERS_PER_UNIT } from "@/lib/geo";
import { useSimulation, useUiStore } from "@/lib/state";
import type { Business, MapPoint, UseSimulation, Vacancy } from "@/lib/types";
import { placedVacancies } from "./placed-vacancies";

interface FocusRing {
  meters: number;
  /** In map units. */
  radius: number;
}

export interface FocusRival {
  business: Business;
  at: MapPoint;
  /** Sells the same thing. The others only overlap a little. */
  direct: boolean;
  distanceM: number;
}

export interface StorefrontFocusData {
  vacancy: Vacancy;
  result: UseSimulation;
  at: MapPoint;
  /** Where interest has halved. */
  half: FocusRing;
  /** Where it ends. */
  limit: FocusRing;
  /** Closest first. */
  rivals: FocusRival[];
}

/** The selected storefront with the business type in focus, or null when none is selected. */
export function useStorefrontFocus(model: CityModel): StorefrontFocusData | null {
  const vacancyId = useUiStore((state) => state.vacancyId);
  const activeUse = useUiStore((state) => state.activeUse);
  const simulation = useSimulation(vacancyId);
  return useMemo(() => {
    const vacancy = vacancyId ? model.vacancyById.get(vacancyId) : undefined;
    const use = activeUse ?? simulation?.winner;
    const result = simulation?.uses.find((item) => item.use === use) ?? simulation?.uses[0];
    const place = vacancy && placedVacancies(model).byId.get(vacancy.id);
    if (!vacancy || !result || !place) return null;
    const { halfDistanceM, maxDistanceM } = result.catchment;
    const ring = (meters: number): FocusRing => ({ meters, radius: meters / METERS_PER_UNIT });
    const rivals = model.placed
      .map(({ u, v, business }): FocusRival & { pull: number } => {
        const pull = competitionWith(model, result.use, business);
        return {
          business,
          at: [u, v],
          pull,
          direct: pull >= model.assumptions.competitors.namedFrom,
          distanceM: Math.hypot(u - place.at[0], v - place.at[1]) * METERS_PER_UNIT,
        };
      })
      .filter(
        ({ business, distanceM, pull }) =>
          pull > 0 &&
          distanceM <= maxDistanceM &&
          business.category === model.assumptions.uses[result.use].category,
      )
      .sort((a, b) => a.distanceM - b.distanceM);
    return {
      vacancy,
      result,
      at: place.at,
      half: ring(halfDistanceM),
      limit: ring(maxDistanceM),
      rivals,
    };
  }, [model, vacancyId, activeUse, simulation]);
}
