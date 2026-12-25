"use client";

import { useMemo } from "react";
import type { CityModel } from "../engine";
import type { Neighborhood, NeighborhoodModel, Vacancy, VacancySimulation } from "../types";
import { getSimulation, useDataStore } from "./data-store";
import { useUiStore } from "./ui-store";

/** The computed city, or null while the dataset loads. */
export function useCityModel(): CityModel | null {
  return useDataStore((state) => state.model);
}

/** Simulation for one storefront. Undefined while loading or for an unknown id. */
export function useSimulation(vacancyId: string | null): VacancySimulation | undefined {
  const model = useCityModel();
  return useMemo(
    () => (model && vacancyId ? getSimulation(model, vacancyId) : undefined),
    [model, vacancyId],
  );
}

export interface Selection {
  neighborhood?: Neighborhood;
  neighborhoodModel?: NeighborhoodModel;
  vacancy?: Vacancy;
}

/** What is selected on the map, ignoring ids that are not in this dataset. */
export function useSelection(): Selection {
  const model = useCityModel();
  const neighborhoodId = useUiStore((state) => state.neighborhoodId);
  const vacancyId = useUiStore((state) => state.vacancyId);
  return useMemo(() => {
    if (!model) return {};
    const vacancy = vacancyId ? model.vacancyById.get(vacancyId) : undefined;
    const areaId = vacancy?.neighborhoodId ?? neighborhoodId;
    return {
      vacancy,
      neighborhood: areaId ? model.neighborhoodById.get(areaId) : undefined,
      neighborhoodModel: areaId ? model.neighborhoods[areaId] : undefined,
    };
  }, [model, neighborhoodId, vacancyId]);
}
