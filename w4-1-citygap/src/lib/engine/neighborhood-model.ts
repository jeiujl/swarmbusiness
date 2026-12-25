import {
  CATEGORY_IDS,
  SCORE_COMPONENTS,
  type Business,
  type CategoryId,
  type CategoryModel,
  type Dataset,
  type Neighborhood,
  type NeighborhoodModel,
  type OpportunityScore,
  type ScoreComponentId,
  type SizeTier,
  type SupplyStatus,
} from "../types";
import { annualWorkerSpend, type Assumptions } from "./assumptions";
import { clamp, ratio, scale, sum } from "./math";
import { missingBusinesses } from "./missing";
import { businessCapacity } from "./supply";

/** How spending moves with household income. A missing or zero income leaves it unchanged. */
export function incomeAdjustment(
  income: number,
  category: CategoryId,
  assumptions: Assumptions,
): number {
  const { min, max } = assumptions.incomeAdjustmentBounds;
  if (!(income > 0)) return 1;
  const elasticity = assumptions.categories[category].incomeElasticity;
  return clamp((income / assumptions.referenceIncome) ** elasticity, min, max);
}

function supplyStatus(saturation: number, { supply }: Assumptions): SupplyStatus {
  if (saturation < supply.underservedBelow) return "underserved";
  return saturation <= supply.fullAbove ? "balanced" : "saturated";
}

function buildScore(
  raw: Record<ScoreComponentId, number>,
  scaledLeakage: number,
  assumptions: Assumptions,
): OpportunityScore {
  const { weights, ranges } = assumptions.score;
  const components = SCORE_COMPONENTS.map((id) => {
    const input = id === "leakage" ? scaledLeakage : raw[id];
    const scaled = scale(input, ranges[id].from, ranges[id].to);
    return { id, raw: raw[id], scaled, weight: weights[id], points: scaled * weights[id] * 100 };
  });
  return { total: sum(components.map((component) => component.points)), components };
}

function modelCategory(
  area: Neighborhood,
  category: CategoryId,
  spendPerHousehold: number,
  businesses: Business[],
  vacancyCount: number,
  assumptions: Assumptions,
): CategoryModel {
  const settings = assumptions.categories[category];
  const adjustment = incomeAdjustment(area.medianHouseholdIncome, category, assumptions);
  const residentDemand = area.households * spendPerHousehold * adjustment;
  const workerDemand =
    category === "restaurants" ? area.daytimeWorkers * annualWorkerSpend(assumptions) : 0;
  const demand = residentDemand + workerDemand;

  const countBySize: Record<SizeTier, number> = { small: 0, medium: 0, large: 0 };
  let capacity = 0;
  for (const business of businesses) {
    countBySize[business.sizeTier] += 1;
    capacity += businessCapacity(business, assumptions);
  }

  const localDemand = demand * settings.localShare;
  const captured = Math.min(capacity, localDemand);
  const gap = demand - captured;
  const leakage = ratio(gap, demand);
  const recoverable = Math.max(0, localDemand - captured);
  const saturation = localDemand > 0 ? capacity / localDemand : capacity > 0 ? 2 : 0;
  const hasDemand = demand > 0;

  return {
    category,
    spendPerHousehold,
    incomeAdjustment: adjustment,
    residentDemand,
    workerDemand,
    demand,
    businessCount: businesses.length,
    countBySize,
    capacity,
    localShare: settings.localShare,
    captured,
    gap,
    leakage,
    recoverable,
    saturation,
    status: hasDemand
      ? supplyStatus(saturation, assumptions)
      : capacity > 0
        ? "saturated"
        : "balanced",
    score: hasDemand
      ? buildScore(
          {
            gap: recoverable / settings.capacity.medium,
            leakage,
            growth: area.growthRate,
            vacancy: vacancyCount,
            competition: saturation,
          },
          ratio(recoverable, localDemand),
          assumptions,
        )
      : emptyScore(assumptions),
  };
}

function emptyScore(assumptions: Assumptions): OpportunityScore {
  return {
    total: 0,
    components: SCORE_COMPONENTS.map((id) => ({
      id,
      raw: 0,
      scaled: 0,
      weight: assumptions.score.weights[id],
      points: 0,
    })),
  };
}

/** Part best category, part average by demand. Components blend the same way, so they still add up. */
function blendScores(categories: CategoryModel[], assumptions: Assumptions): OpportunityScore {
  const demand = sum(categories.map((category) => category.demand));
  if (demand === 0) return emptyScore(assumptions);
  const { bestCategoryWeight } = assumptions.score;
  const best = categories.reduce((a, b) => (b.score.total > a.score.total ? b : a));
  const components = SCORE_COMPONENTS.map((id, i) => {
    const average = (pick: (model: CategoryModel) => number) =>
      sum(categories.map((category) => pick(category) * category.demand)) / demand;
    const blend = (pick: (model: CategoryModel) => number) =>
      bestCategoryWeight * pick(best) + (1 - bestCategoryWeight) * average(pick);
    return {
      id,
      raw: blend((category) => category.score.components[i].raw),
      scaled: blend((category) => category.score.components[i].scaled),
      weight: assumptions.score.weights[id],
      points: blend((category) => category.score.components[i].points),
    };
  });
  return { total: sum(components.map((component) => component.points)), components };
}

export function buildNeighborhoodModels(
  dataset: Dataset,
  assumptions: Assumptions,
): { models: Record<string, NeighborhoodModel>; ranking: string[] } {
  const spending = new Map(dataset.spending.map((row) => [row.neighborhoodId, row.perHousehold]));
  const businesses = new Map<string, Map<CategoryId, Business[]>>();
  for (const business of dataset.businesses) {
    let byCategory = businesses.get(business.neighborhoodId);
    if (!byCategory) businesses.set(business.neighborhoodId, (byCategory = new Map()));
    const list = byCategory.get(business.category);
    if (list) list.push(business);
    else byCategory.set(business.category, [business]);
  }
  const vacancies = new Map<string, { count: number; sqft: number }>();
  for (const vacancy of dataset.vacancies) {
    const entry = vacancies.get(vacancy.neighborhoodId) ?? { count: 0, sqft: 0 };
    entry.count += 1;
    entry.sqft += vacancy.sqft;
    vacancies.set(vacancy.neighborhoodId, entry);
  }

  const models = dataset.neighborhoods.map((area): NeighborhoodModel => {
    const vacant = vacancies.get(area.id) ?? { count: 0, sqft: 0 };
    const local = businesses.get(area.id);
    const rows = CATEGORY_IDS.map((category) =>
      modelCategory(
        area,
        category,
        spending.get(area.id)?.[category] ?? assumptions.categories[category].defaultSpend,
        local?.get(category) ?? [],
        vacant.count,
        assumptions,
      ),
    );
    const total = (pick: (model: CategoryModel) => number) => sum(rows.map(pick));
    const demand = total((row) => row.demand);
    const gap = total((row) => row.gap);
    return {
      id: area.id,
      categories: Object.fromEntries(rows.map((row) => [row.category, row])) as Record<
        CategoryId,
        CategoryModel
      >,
      totals: {
        demand,
        captured: total((row) => row.captured),
        gap,
        recoverable: total((row) => row.recoverable),
        capacity: total((row) => row.capacity),
        leakage: ratio(gap, demand),
      },
      vacancyCount: vacant.count,
      vacantSqft: vacant.sqft,
      businessCount: total((row) => row.businessCount),
      score: blendScores(rows, assumptions),
      rank: 0,
      missing: missingBusinesses(rows, (category) => local?.get(category) ?? [], assumptions),
    };
  });

  const ranked = [...models].sort((a, b) => b.score.total - a.score.total || (a.id < b.id ? -1 : 1));
  ranked.forEach((model, i) => (model.rank = i + 1));
  return {
    models: Object.fromEntries(models.map((model) => [model.id, model])),
    ranking: ranked.map((model) => model.id),
  };
}
