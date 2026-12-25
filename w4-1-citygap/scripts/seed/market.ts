import type { CategoryId, SegmentId, SizeTier } from "../../src/lib/types";

/**
 * What the seed assumes about household budgets and shop sales, so that supply lands near demand.
 *
 * These figures started out equal to the model's assumptions and are kept apart on purpose. The
 * dataset is an input to the model, and tuning the model must not rewrite the data it is tested on.
 */

interface Market {
  /** Annual spending per household before household make-up and income. */
  spend: number;
  /** How strongly income moves spending. 0.5 means 10% more income gives 5% more spending. */
  incomeElasticity: number;
  /** Share of spending that stays close to home when the shops are there. */
  localShare: number;
  /** Average share of that local spending the existing shops can serve. */
  supplyLevel: number;
  /** Annual sales of a shop by size, before the format factor. */
  sales: Record<SizeTier, number>;
}

export const MARKET: Record<CategoryId, Market> = {
  groceries: {
    spend: 8_200, incomeElasticity: 0.32, localShare: 0.88, supplyLevel: 0.92,
    sales: { small: 3_200_000, medium: 16_000_000, large: 42_000_000 },
  },
  restaurants: {
    spend: 3_400, incomeElasticity: 0.72, localShare: 0.35, supplyLevel: 0.84,
    sales: { small: 1_200_000, medium: 3_000_000, large: 7_000_000 },
  },
  fitness: {
    spend: 760, incomeElasticity: 0.85, localShare: 0.68, supplyLevel: 0.5,
    sales: { small: 800_000, medium: 2_400_000, large: 5_600_000 },
  },
  clinics: {
    spend: 1_650, incomeElasticity: 0.6, localShare: 0.62, supplyLevel: 0.72,
    sales: { small: 1_100_000, medium: 3_000_000, large: 6_500_000 },
  },
  laundry: {
    spend: 640, incomeElasticity: -0.15, localShare: 0.7, supplyLevel: 0.6,
    sales: { small: 650_000, medium: 1_500_000, large: 3_000_000 },
  },
  pharmacy: {
    spend: 1_150, incomeElasticity: 0.18, localShare: 0.8, supplyLevel: 0.8,
    sales: { small: 2_100_000, medium: 4_800_000, large: 8_600_000 },
  },
  childcare: {
    spend: 1_180, incomeElasticity: 0.4, localShare: 0.74, supplyLevel: 0.48,
    sales: { small: 1_000_000, medium: 2_200_000, large: 4_200_000 },
  },
};

const FORMAT_FACTOR: Record<SegmentId, number> = {
  supermarket: 1, "small-grocer": 1, greengrocer: 0.75, "specialty-food": 0.55, convenience: 0.4,
  cafe: 0.45, "bakery-cafe": 0.55, restaurant: 1, takeout: 0.75, bar: 1.05,
  gym: 1, studio: 0.55, "martial-arts": 0.45, recreation: 1.05,
  medical: 1.1, dental: 1.15, physio: 0.85, optical: 0.8, salon: 0.6, barber: 0.4, spa: 0.7,
  laundromat: 1, "dry-cleaner": 0.95, tailor: 0.45, repair: 0.6,
  pharmacy: 1,
  daycare: 1, preschool: 0.75, "after-school": 0.55,
};

const REFERENCE_INCOME = 84_000;
/** Coffee, lunch and snacks per worker per year. */
const WORKER_SPEND = 11.5 * 230 * 0.62;

export function typicalSales(category: CategoryId, segment: SegmentId, size: SizeTier): number {
  return MARKET[category].sales[size] * FORMAT_FACTOR[segment];
}

/** Annual spending by residents, and by people who work nearby in the case of food. */
export function localDemand(
  category: CategoryId,
  area: { households: number; medianHouseholdIncome: number; daytimeWorkers: number },
  spendPerHousehold: number,
): number {
  const { incomeElasticity } = MARKET[category];
  const income = (area.medianHouseholdIncome / REFERENCE_INCOME) ** incomeElasticity;
  const residents = area.households * spendPerHousehold * Math.min(1.55, Math.max(0.72, income));
  return residents + (category === "restaurants" ? area.daytimeWorkers * WORKER_SPEND : 0);
}
