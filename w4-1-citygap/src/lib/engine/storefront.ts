import { USES } from "../catalog";
import * as format from "../format";
import { METERS_PER_UNIT } from "../geo/projection";
import {
  FIT_COMPONENT_IDS,
  USE_IDS,
  type Competitor,
  type FitComponent,
  type FitComponentId,
  type SimulationFlag,
  type UseId,
  type UseSimulation,
  type Vacancy,
  type VacancySimulation,
  type Viability,
} from "../types";
import type { UseAssumptions } from "./assumptions";
import type { CityModel } from "./city-model";
import { clamp, distanceWeight, ratio, scale, scaleLog, sum } from "./math";
import { writeVerdict } from "./verdict";

/** Distances from one storefront to everything around it, measured once and shared by every use. */
interface Surroundings {
  pointDistances: Float64Array;
  businessDistances: Float64Array;
  /** 1 where transit is excellent, higher where most trips are by car. */
  reach: number;
}

function surroundings(model: CityModel, vacancy: Vacancy): Surroundings {
  const [u, v] = model.projection.toMap([vacancy.lng, vacancy.lat]);
  const measure = (items: { u: number; v: number }[]) =>
    Float64Array.from(items, (item) => Math.hypot(item.u - u, item.v - v) * METERS_PER_UNIT);
  const transitScore = model.neighborhoodById.get(vacancy.neighborhoodId)?.transitScore ?? 50;
  return {
    pointDistances: measure(model.points),
    businessDistances: measure(model.placed),
    reach: 1 + model.assumptions.reach.carBonus * (1 - clamp(transitScore, 0, 100) / 100),
  };
}

/** Riders who pass the door each day. Falls off quickly with distance from the stop. */
export function passingRiders(model: CityModel, vacancy: Vacancy): number {
  const { mode, dailyRiders, distanceM } = vacancy.nearestTransit;
  if (mode === "none") return 0;
  const { halfDistanceM, maxDistanceM } = model.assumptions.transit;
  return dailyRiders * distanceWeight(distanceM, halfDistanceM, maxDistanceM);
}

const COMPETITORS_LISTED = 8;
const PAYBACK_LIMIT_MONTHS = 120;
const STRONG_PAYBACK_MONTHS = 48;

function simulateUse(
  model: CityModel,
  vacancy: Vacancy,
  use: UseId,
  around: Surroundings,
): Omit<UseSimulation, "rank"> {
  const { assumptions } = model;
  const settings = assumptions.uses[use];
  const category = assumptions.categories[settings.category];
  const halfDistanceM = settings.halfDistanceM * around.reach;
  const maxDistanceM = settings.maxDistanceM * around.reach;

  /* Who can reach the door, and what they spend. */
  let residentDemand = 0;
  let workerDemand = 0;
  let population = 0;
  let households = 0;
  let workers = 0;
  model.points.forEach((point, i) => {
    const distance = around.pointDistances[i];
    if (distance > maxDistanceM) return;
    const weight = distanceWeight(distance, halfDistanceM, maxDistanceM);
    population += point.population;
    households += point.households;
    workers += point.workers;
    residentDemand +=
      weight * point.spend[settings.category] * settings.shareOfCategory * category.localShare;
    workerDemand += weight * point.workers * settings.workerSpend;
  });
  const reachableDemand = residentDemand + workerDemand;

  /* Who already serves them. */
  let reachableSupply = 0;
  const competitors: Competitor[] = [];
  model.placed.forEach(({ business, capacity }, i) => {
    if (business.category !== settings.category) return;
    const distance = around.businessDistances[i];
    if (distance > maxDistanceM) return;
    const directness = business.segment
      ? (settings.competesWith[business.segment] ?? 0)
      : settings.defaultCompetition;
    if (directness === 0) return;
    const competing = distanceWeight(distance, halfDistanceM, maxDistanceM) * capacity * directness;
    reachableSupply += competing;
    competitors.push({
      businessId: business.id,
      name: business.name,
      category: business.category,
      segment: business.segment,
      sizeTier: business.sizeTier,
      distanceM: distance,
      competingCapacity: competing,
    });
  });
  const unmetSpend = Math.max(0, reachableDemand - reachableSupply);
  const servedSpend = Math.min(reachableDemand, reachableSupply);

  /* What one store here could sell, and what the floor space allows. */
  const leasedSqft = Math.min(vacancy.sqft, settings.size.max);
  const riders = passingRiders(model, vacancy);
  const transitSales =
    riders * settings.transitStopRate * settings.ticket * settings.daysOpen;
  const unmetSales = unmetSpend * settings.unmetCapture;
  const competitorSales = servedSpend * settings.competitorCapture;
  const demandCeiling = unmetSales + competitorSales + transitSales;
  const spaceCeiling = leasedSqft * settings.maxSalesPsf;
  const base = Math.min(demandCeiling, spaceCeiling);
  const filled = ratio(base, demandCeiling);

  const visits = base / (settings.ticket * settings.daysOpen);
  const transitShare = ratio(transitSales, demandCeiling);
  const residentShare = ratio(residentDemand, reachableDemand);

  /* Rent, fit-out and payback. */
  const grossPsf = vacancy.askingRentPsf + vacancy.additionalRentPsf;
  const annualRent = grossPsf * leasedSqft;
  const rentRatio = base > 0 ? annualRent / base : Number.POSITIVE_INFINITY;
  const fitOutPsf = settings.fitOutPsf * assumptions.condition[vacancy.condition];
  const fitOutTotal = fitOutPsf * leasedSqft;
  const annualCashFlow = base * settings.marginBeforeRent - annualRent;
  const paybackMonths = annualCashFlow > 0 ? (fitOutTotal / annualCashFlow) * 12 : null;

  /* What it does for the landlord. */
  const { uplift: landlord } = assumptions;
  const healthyRatio = (settings.rentRatio.low + settings.rentRatio.high) / 2;
  const supportableRentPsf = Math.max(
    0,
    (base * healthyRatio) / leasedSqft - vacancy.additionalRentPsf,
  );
  const rentUplift =
    vacancy.askingRentPsf > 0
      ? clamp(
          landlord.negotiatedShare * (supportableRentPsf / vacancy.askingRentPsf - 1),
          landlord.minRentChange,
          landlord.maxRentChange,
        )
      : 0;
  const achievableRentPsf = vacancy.askingRentPsf * (1 + rentUplift);
  const vacantValuePsf = vacantValuePerSqft(model, vacancy);
  const valueVacant = vacantValuePsf * vacancy.sqft;
  const valueLeased =
    (achievableRentPsf * (1 - landlord.nonRecoverable) * leasedSqft) / settings.capRate +
    vacantValuePsf * (vacancy.sqft - leasedSqft);

  /* Reasons for caution. */
  const flags = findFlags(vacancy, use, settings, {
    leasedSqft,
    rentRatio,
    paybackMonths,
    unmetSpend,
    reachableDemand,
  });
  const blocked = flags.some((flag) => flag.severity === "stop");

  const fitComponents = scoreFit(model, vacancy, use, settings, {
    paybackMonths,
    unmetCaptured: unmetSales * filled,
    unmetShare: ratio(unmetSpend, reachableDemand),
    rentRatio,
    leasedSqft,
  });
  const fitScore = blocked ? 0 : sum(fitComponents.map((component) => component.points));

  return {
    vacancyId: vacancy.id,
    use,
    viability: blocked
      ? "blocked"
      : judge(fitScore, paybackMonths, rentRatio, settings, assumptions.fit),
    flags,
    leasedSqft,
    catchment: {
      halfDistanceM,
      maxDistanceM,
      population,
      households,
      workers,
      reachableDemand,
      reachableSupply,
      unmetSpend,
    },
    footTraffic: {
      total: visits,
      fromResidents: visits * (1 - transitShare) * residentShare,
      fromWorkers: visits * (1 - transitShare) * (1 - residentShare),
      fromTransit: visits * transitShare,
    },
    capture: {
      unmetCaptured: unmetSales * filled,
      unmetShare: ratio(unmetSales * filled, unmetSpend),
      fromCompetitors: competitorSales * filled,
      fromTransit: transitSales * filled,
    },
    revenue: {
      low: base * settings.revenueBand.low,
      base,
      high: base * settings.revenueBand.high,
      limitedBy: demandCeiling > spaceCeiling ? "space" : "demand",
      demandCeiling,
      spaceCeiling,
    },
    rent: {
      netPsf: vacancy.askingRentPsf,
      grossPsf,
      annual: annualRent,
      ratio: rentRatio,
      healthyLow: settings.rentRatio.low,
      healthyHigh: settings.rentRatio.high,
    },
    fitOut: { psf: fitOutPsf, total: fitOutTotal },
    economics: {
      marginBeforeRent: settings.marginBeforeRent,
      annualCashFlow,
      paybackMonths,
    },
    uplift: {
      supportableRentPsf,
      achievableRentPsf,
      rentUplift,
      valueVacant,
      valueLeased,
      valueUplift: valueLeased - valueVacant,
      capRate: settings.capRate,
    },
    competitors: competitors
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, COMPETITORS_LISTED),
    fitScore,
    fitComponents,
  };
}

/** What an investor would pay per square foot while the unit sits empty. */
export function vacantValuePerSqft(model: CityModel, vacancy: Vacancy): number {
  const { uplift } = model.assumptions;
  const discount = Math.min(
    uplift.maxVacancyDiscount,
    (vacancy.daysVacant / 365) * uplift.vacancyDiscountPerYear,
  );
  return (
    (vacancy.askingRentPsf * (1 - uplift.nonRecoverable) * (1 - discount)) /
    (uplift.baseCapRate + uplift.vacantYieldPremium)
  );
}

function findFlags(
  vacancy: Vacancy,
  use: UseId,
  settings: UseAssumptions,
  results: {
    leasedSqft: number;
    rentRatio: number;
    paybackMonths: number | null;
    unmetSpend: number;
    reachableDemand: number;
  },
): SimulationFlag[] {
  const { label, phrase } = USES[use];
  const flags: SimulationFlag[] = [];
  if (vacancy.zoning.prohibited.includes(use)) {
    flags.push({
      code: "zoning-prohibited",
      severity: "stop",
      message: `Zoning ${vacancy.zoning.code} does not allow ${phrase}.`,
    });
  }
  if (vacancy.sqft < settings.size.min) {
    flags.push({
      code: "too-small",
      severity: "stop",
      message: `${label} needs at least ${format.sqft(settings.size.min)}. This unit has ${format.sqft(vacancy.sqft)}.`,
    });
  }
  if (vacancy.zoning.conditional.includes(use)) {
    flags.push({
      code: "zoning-conditional",
      severity: "caution",
      message: "Needs a zoning approval before a lease can close.",
    });
  }
  if (vacancy.sqft > settings.size.max) {
    flags.push({
      code: "part-of-unit",
      severity: "caution",
      message: `Would lease ${format.sqft(results.leasedSqft)} of ${format.sqft(vacancy.sqft)}, so the unit must be divided.`,
    });
  }
  if (results.reachableDemand > 0 && results.unmetSpend === 0) {
    flags.push({
      code: "saturated",
      severity: "caution",
      message: "Nearby competitors can already serve all local demand.",
    });
  }
  if (results.rentRatio > settings.rentRatio.high) {
    flags.push({
      code: "rent-heavy",
      severity: "caution",
      message: Number.isFinite(results.rentRatio)
        ? `Rent would take ${format.percent(results.rentRatio)} of sales. Healthy is ${format.percent(settings.rentRatio.high)} or less.`
        : "There are no sales to cover the rent.",
    });
  }
  if (results.paybackMonths === null) {
    flags.push({
      code: "no-payback",
      severity: "caution",
      message: "Sales do not cover operating costs and rent, so the fit-out is never repaid.",
    });
  } else if (results.paybackMonths > PAYBACK_LIMIT_MONTHS) {
    flags.push({
      code: "slow-payback",
      severity: "caution",
      message: "The fit-out would take more than ten years to repay.",
    });
  }
  return flags;
}

function scoreFit(
  model: CityModel,
  vacancy: Vacancy,
  use: UseId,
  settings: UseAssumptions,
  results: {
    paybackMonths: number | null;
    unmetCaptured: number;
    unmetShare: number;
    rentRatio: number;
    leasedSqft: number;
  },
): FitComponent[] {
  const { fit } = model.assumptions;
  const raw: Record<FitComponentId, number> = {
    economics: results.paybackMonths ?? Number.POSITIVE_INFINITY,
    "unmet-spend": results.unmetCaptured,
    "rent-health": results.rentRatio,
    competition: results.unmetShare,
    "space-fit": results.leasedSqft,
  };
  const scaled: Record<FitComponentId, number> = {
    economics:
      results.paybackMonths === null
        ? 0
        : scale(results.paybackMonths, fit.payback.worst, fit.payback.best),
    "unmet-spend": scaleLog(results.unmetCaptured, fit.unmetSpend.from, fit.unmetSpend.to),
    "rent-health": rentHealth(results.rentRatio, settings.rentRatio),
    competition: scale(results.unmetShare, fit.unmetShare.from, fit.unmetShare.to),
    "space-fit":
      spaceFit(vacancy.sqft, settings.size) * (vacancy.zoning.conditional.includes(use) ? 0.5 : 1),
  };
  return FIT_COMPONENT_IDS.map((id) => ({
    id,
    raw: raw[id],
    scaled: scaled[id],
    weight: fit.weights[id],
    points: scaled[id] * fit.weights[id] * 100,
  }));
}

/** Full marks at or below the healthy range, half marks at the top of it, none at double. */
function rentHealth(rentRatio: number, healthy: { low: number; high: number }): number {
  if (!Number.isFinite(rentRatio)) return 0;
  if (rentRatio <= healthy.high) return 0.5 + 0.5 * scale(rentRatio, healthy.high, healthy.low);
  return 0.5 * scale(rentRatio, healthy.high * 2, healthy.high);
}

/** Full marks at the ideal size, fewer toward the smallest or largest workable unit. */
function spaceFit(unitSqft: number, size: { min: number; ideal: number; max: number }): number {
  if (unitSqft < size.min) return 0;
  if (unitSqft > size.max) return 0.35 * clamp((size.max * 2.5) / unitSqft, 0.3, 1);
  const edge = unitSqft < size.ideal ? size.min : size.max;
  return 0.45 + 0.55 * scaleLog(unitSqft, edge, size.ideal);
}

function judge(
  fitScore: number,
  paybackMonths: number | null,
  rentRatio: number,
  settings: UseAssumptions,
  fit: CityModel["assumptions"]["fit"],
): Viability {
  if (paybackMonths === null || paybackMonths > PAYBACK_LIMIT_MONTHS) return "weak";
  if (
    fitScore >= fit.strongAt &&
    paybackMonths <= STRONG_PAYBACK_MONTHS &&
    rentRatio <= settings.rentRatio.high
  ) {
    return "strong";
  }
  return fitScore >= fit.workableAt ? "workable" : "weak";
}

const VIABILITY_ORDER: Record<Viability, number> = { strong: 0, workable: 0, weak: 1, blocked: 2 };

/** Tests every business type inside one vacant storefront and picks the best. */
export function simulateVacancy(model: CityModel, vacancyId: string): VacancySimulation {
  const vacancy = model.vacancyById.get(vacancyId);
  if (!vacancy) throw new Error(`Unknown vacancy "${vacancyId}"`);
  const around = surroundings(model, vacancy);
  const uses = USE_IDS.map((use) => simulateUse(model, vacancy, use, around))
    .sort(
      (a, b) =>
        VIABILITY_ORDER[a.viability] - VIABILITY_ORDER[b.viability] ||
        b.fitScore - a.fitScore ||
        b.revenue.base - a.revenue.base ||
        USE_IDS.indexOf(a.use) - USE_IDS.indexOf(b.use),
    )
    .map((result, i): UseSimulation => ({ ...result, rank: i + 1 }));
  const best = uses[0];
  const winner = best.viability === "strong" || best.viability === "workable" ? best.use : null;
  return {
    vacancyId,
    uses,
    winner,
    verdict: writeVerdict(model, vacancy, uses, winner),
  };
}
