import type { LeaderboardRow, VacancySimulation } from "../types";
import type { CityModel } from "./city-model";
import { simulateVacancy } from "./storefront";

export interface BatchOptions {
  /** Called after each slice of work with the results so far. */
  onProgress?: (done: number, total: number, latest: VacancySimulation[]) => void;
  signal?: AbortSignal;
  /** Longest stretch of work before yielding to the page, in milliseconds. */
  budgetMs?: number;
}

/** Runs every storefront without blocking the page. */
export async function simulateAll(
  model: CityModel,
  { onProgress, signal, budgetMs = 12 }: BatchOptions = {},
): Promise<Record<string, VacancySimulation>> {
  const ids = model.dataset.vacancies.map((vacancy) => vacancy.id);
  const results: Record<string, VacancySimulation> = {};
  let index = 0;
  while (index < ids.length) {
    signal?.throwIfAborted();
    const started = performance.now();
    const latest: VacancySimulation[] = [];
    do {
      const id = ids[index++];
      latest.push((results[id] = simulateVacancy(model, id)));
    } while (index < ids.length && performance.now() - started < budgetMs);
    onProgress?.(index, ids.length, latest);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return results;
}

/** Same results in one go, for scripts, tests and API routes. */
export function simulateAllNow(model: CityModel): Record<string, VacancySimulation> {
  return Object.fromEntries(
    model.dataset.vacancies.map((vacancy) => [vacancy.id, simulateVacancy(model, vacancy.id)]),
  );
}

/** Every storefront paired with every use it could hold, best opportunity first. */
export function buildLeaderboard(
  model: CityModel,
  simulations: Record<string, VacancySimulation>,
): LeaderboardRow[] {
  const { fitWeight } = model.assumptions.opportunity;
  const rows: LeaderboardRow[] = [];
  for (const vacancy of model.dataset.vacancies) {
    const simulation = simulations[vacancy.id];
    if (!simulation) continue;
    const area = model.neighborhoodById.get(vacancy.neighborhoodId);
    const neighborhoodScore = model.neighborhoods[vacancy.neighborhoodId]?.score.total ?? 0;
    for (const result of simulation.uses) {
      if (result.viability === "blocked") continue;
      rows.push({
        rank: 0,
        vacancyId: vacancy.id,
        use: result.use,
        isBestFit: result.use === simulation.winner,
        address: vacancy.unit ? `${vacancy.address}, ${vacancy.unit}` : vacancy.address,
        neighborhoodId: vacancy.neighborhoodId,
        neighborhoodName: area?.name ?? "Unassigned",
        district: area?.district ?? "Unassigned",
        sqft: vacancy.sqft,
        leasedSqft: result.leasedSqft,
        askingRentPsf: vacancy.askingRentPsf,
        daysVacant: vacancy.daysVacant,
        frontageType: vacancy.frontageType,
        viability: result.viability,
        fitScore: result.fitScore,
        neighborhoodScore,
        opportunity: result.fitScore * fitWeight + neighborhoodScore * (1 - fitWeight),
        unmetSpend: result.catchment.unmetSpend,
        unmetCaptured: result.capture.unmetCaptured,
        dailyVisits: result.footTraffic.total,
        revenueLow: result.revenue.low,
        revenueBase: result.revenue.base,
        revenueHigh: result.revenue.high,
        rentRatio: result.rent.ratio,
        fitOutCost: result.fitOut.total,
        paybackMonths: result.economics.paybackMonths,
        rentUplift: result.uplift.rentUplift,
        valueUplift: result.uplift.valueUplift,
      });
    }
  }
  rows.sort(
    (a, b) =>
      b.opportunity - a.opportunity ||
      b.unmetCaptured - a.unmetCaptured ||
      (a.vacancyId < b.vacancyId ? -1 : a.vacancyId > b.vacancyId ? 1 : 0),
  );
  rows.forEach((row, i) => (row.rank = i + 1));
  return rows;
}
