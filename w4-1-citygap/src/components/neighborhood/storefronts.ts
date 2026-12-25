import type { CityModel } from "@/lib/engine";
import { getSimulation } from "@/lib/state";
import type { UseId, Vacancy, VacancySimulation } from "@/lib/types";

export interface Storefront {
  vacancy: Vacancy;
  simulation: VacancySimulation;
}

/** The vacant storefronts of one neighborhood, best first. Those that nothing suits come last. */
export function storefrontsIn(model: CityModel, neighborhoodId: string): Storefront[] {
  const promise = ({ winner, uses }: VacancySimulation) => (winner === null ? -1 : uses[0].fitScore);
  return model.dataset.vacancies
    .filter((vacancy) => vacancy.neighborhoodId === neighborhoodId)
    .flatMap((vacancy) => {
      const simulation = getSimulation(model, vacancy.id);
      return simulation ? { vacancy, simulation } : [];
    })
    .sort((a, b) => promise(b.simulation) - promise(a.simulation));
}

/** Where a business type would do best, among storefronts whose asking rent it can pay. */
export function bestStorefrontFor(use: UseId, storefronts: Storefront[]): Vacancy | null {
  const suited = storefronts.flatMap(({ vacancy, simulation }) => {
    const result = simulation.uses.find((candidate) => candidate.use === use);
    return result?.viability === "strong" || result?.viability === "workable"
      ? { vacancy, fitScore: result.fitScore }
      : [];
  });
  return suited.sort((a, b) => b.fitScore - a.fitScore)[0]?.vacancy ?? null;
}
