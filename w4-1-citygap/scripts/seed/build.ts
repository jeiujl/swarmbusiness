import type { Business, Neighborhood, SpendingProfile, Vacancy } from "../../src/lib/types";
import { buildBusinesses } from "./businesses";
import { buildNeighborhoods, buildSpending } from "./neighborhoods";
import type { PooledAddress } from "./inputs";
import { buildVacancies } from "./vacancies";

export interface DemoTables {
  neighborhoods: Neighborhood[];
  spending: SpendingProfile[];
  businesses: Business[];
  vacancies: Vacancy[];
}

/** The whole modeled city. The same inputs always give the same tables. */
export function buildDemoTables(): DemoTables {
  const neighborhoods = buildNeighborhoods();
  const spending = buildSpending(neighborhoods);
  const taken = new Set<PooledAddress>();
  const vacancies = buildVacancies(neighborhoods, taken);
  const businesses = buildBusinesses(neighborhoods, spending, vacancies, taken);
  return { neighborhoods, spending, businesses, vacancies };
}
