import type { UseId, UseSimulation, Vacancy } from "../types";
import type { Assumptions } from "./assumptions";
import type { CityModel } from "./city-model";

/** What an investor would pay per square foot while the unit sits empty. */
export function vacantValuePerSqft(
  { assumptions }: Pick<CityModel, "assumptions">,
  vacancy: Vacancy,
): number {
  const { nonRecoverable, baseCapRate, vacantYieldPremium } = assumptions.uplift;
  const income = vacancy.askingRentPsf * (1 - nonRecoverable) * (1 - vacancyDiscount(assumptions, vacancy));
  return income / (baseCapRate + vacantYieldPremium);
}

/** Share of value lost to the time the unit has stood empty. */
export function vacancyDiscount({ uplift }: Assumptions, vacancy: Vacancy): number {
  return Math.min(
    uplift.maxVacancyDiscount,
    (vacancy.daysVacant / 365) * uplift.vacancyDiscountPerYear,
  );
}

/** What an investor would pay per square foot of leased space, after the cost of signing the tenant. */
export function leasedValuePerSqft(
  { uplift, uses }: Assumptions,
  use: UseId,
  netRentPsf: number,
): number {
  const leaseUpCost = netRentPsf * (uplift.leaseUpMonths / 12);
  return (netRentPsf * (1 - uplift.nonRecoverable)) / uses[use].capRate - leaseUpCost;
}

/** The most net rent a business could pay per square foot. */
export interface RentLimits {
  /** Still passing every rent and payback test. */
  comfortable: number;
  /** Still workable. */
  highest: number;
}

/**
 * What filling the unit does for its owner. A tenant that can comfortably afford the asking rent
 * lets the landlord win a little more. One that finds it tight signs at the asking rent. One that
 * cannot pay it signs only at the highest rent it can work with.
 */
export function landlordOutcome(
  model: Pick<CityModel, "assumptions">,
  vacancy: Vacancy,
  use: UseId,
  leasedSqft: number,
  limits: RentLimits,
): UseSimulation["uplift"] {
  const { uplift, uses } = model.assumptions;
  const asking = vacancy.askingRentPsf;
  const supportableRentPsf = limits.highest < uplift.lowestRentPsf ? 0 : limits.highest;
  const headroom = limits.comfortable > asking ? 1 - asking / limits.comfortable : 0;
  const achievableRentPsf = Math.min(
    supportableRentPsf,
    asking * (1 + uplift.negotiatedShare * headroom),
  );

  const vacantPsf = vacantValuePerSqft(model, vacancy);
  const valueVacant = vacantPsf * vacancy.sqft;
  const valueLeased =
    leasedValuePerSqft(model.assumptions, use, achievableRentPsf) * leasedSqft +
    vacantPsf * (vacancy.sqft - leasedSqft);
  return {
    supportableRentPsf,
    achievableRentPsf,
    rentUplift: asking > 0 ? achievableRentPsf / asking - 1 : 0,
    valueVacant,
    valueLeased,
    valueUplift: valueLeased - valueVacant,
    capRate: uses[use].capRate,
  };
}
