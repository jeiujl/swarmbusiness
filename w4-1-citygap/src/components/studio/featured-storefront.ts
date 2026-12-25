import type { CityModel } from "@/lib/engine";
import type { Vacancy } from "@/lib/types";

/** The storefront the Toronto demo opens with. */
const DEMO_STOREFRONT = "2950-dundas-st-w";

/** The demo's storefront, or the largest one in the strongest neighborhood that has any. */
export function featuredStorefront(model: CityModel): Vacancy | undefined {
  const demo = model.vacancyById.get(DEMO_STOREFRONT);
  if (demo) return demo;
  const { vacancies } = model.dataset;
  const strongest = model.ranking.find((id) => model.neighborhoods[id].vacancyCount > 0);
  return vacancies
    .filter((vacancy) => vacancy.neighborhoodId === strongest)
    .reduce<Vacancy | undefined>(
      (best, vacancy) => (!best || vacancy.sqft > best.sqft ? vacancy : best),
      undefined,
    );
}
