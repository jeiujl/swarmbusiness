import { CATEGORY_IDS, type CategoryId, type Neighborhood, type SpendingProfile } from "../../src/lib/types";
import { AREA_INPUTS } from "./area-inputs";
import { CHARACTERS } from "./characters";
import { calibration, shapes } from "./inputs";
import { MARKET } from "./market";
import { hundredths, thousandths, toNearest } from "./rounding";

export function buildNeighborhoods(): Neighborhood[] {
  return shapes.map((shape) => {
    const base = calibration[shape.id];
    const inputs = AREA_INPUTS[shape.id];
    const age = {
      under15: thousandths(base.age.under15),
      youth15to24: thousandths(base.age.youth15to24),
      adult25to44: thousandths(base.age.adult25to44),
      adult45to64: thousandths(base.age.adult45to64),
      senior65plus: 0,
    };
    /* The last group takes the rounding, so the five always add up to exactly 1. */
    age.senior65plus = thousandths(
      1 - age.under15 - age.youth15to24 - age.adult25to44 - age.adult45to64,
    );
    return {
      id: shape.id,
      name: shape.name,
      district: shape.district,
      centroid: shape.centroid,
      areaSqKm: hundredths(shape.areaKm2),
      population: toNearest(base.pop, 10),
      households: toNearest(base.hh, 10),
      medianHouseholdIncome: toNearest(base.medianIncome, 500),
      ageMix: age,
      householdSize: hundredths(base.pop / base.hh),
      daytimeWorkers: inputs.workers,
      transitScore: Math.round(base.transitScore),
      growthRate: inputs.growth,
      renterShare: hundredths(base.renterShare),
      onePersonShare: hundredths(base.onePersonShare),
      character: CHARACTERS[shape.id],
    };
  });
}

export function buildSpending(neighborhoods: Neighborhood[]): SpendingProfile[] {
  return neighborhoods.map((area) => spendingOf(area, calibration[area.id].age.under5));
}

/** Household make-up moves spending before income does. */
export function spendingOf(area: Neighborhood, under5: number): SpendingProfile {
  const size = area.householdSize / 2.4;
  const young = area.ageMix.adult25to44 / 0.32;
  const senior = area.ageMix.senior65plus / 0.17;
  const factors: Record<CategoryId, number> = {
    groceries: 0.45 + 0.55 * size,
    restaurants: 0.62 + 0.38 * young,
    fitness: 0.58 + 0.42 * young,
    clinics: 0.7 + 0.3 * senior,
    laundry: 0.55 + 0.45 * ((area.renterShare ?? 0.48) / 0.48),
    pharmacy: 0.55 + 0.45 * senior,
    childcare: 0.12 + 0.88 * ((under5 * area.householdSize) / 0.11),
  };
  const amounts = CATEGORY_IDS.map(
    (category) => [category, toNearest(MARKET[category].spend * factors[category], 10)] as const,
  );
  return {
    neighborhoodId: area.id,
    perHousehold: Object.fromEntries(amounts) as Record<CategoryId, number>,
  };
}
