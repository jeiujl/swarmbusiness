import {
  USE_IDS,
  type UseId,
  type UseSimulation,
  type Vacancy,
  type VacancySimulation,
  type Viability,
} from "../types";
import type { Assumptions, UseAssumptions } from "./assumptions";
import { measureCatchment, passingRiders, surroundings, type Surroundings } from "./catchment";
import type { CityModel } from "./city-model";
import { scoreFit } from "./fit-score";
import { landlordOutcome } from "./landlord";
import { ratio, scaleLog, sum } from "./math";
import { writeVerdict } from "./verdict";
import { findFlags, judge, rentLimits } from "./viability";

/** The space a business would lease. It takes a slightly large unit whole and part of a bigger one. */
function spaceToLease({ space }: Assumptions, { size }: UseAssumptions, unitSqft: number): number {
  return unitSqft <= size.max * space.absorbUpTo ? unitSqft : size.max;
}

/** A store smaller than its ideal size wins less of the spending around it. */
export function sizeFactor({ space }: Assumptions, { size }: UseAssumptions, leasedSqft: number): number {
  return Math.min(1, leasedSqft / size.ideal) ** space.smallStorePull;
}

/** Yearly sales per square foot of a full store. Small stores sell more per square foot. */
export function fullStoreSalesPsf({ salesPsf, size }: UseAssumptions, leasedSqft: number): number {
  const position = scaleLog(leasedSqft, size.min, size.max);
  return salesPsf.smallest + (salesPsf.largest - salesPsf.smallest) * position;
}

/** How the frontage changes sales, for a business that relies on being seen or one that does not. */
export function streetFactor(
  { frontage }: Assumptions,
  { streetReliance }: UseAssumptions,
  vacancy: Pick<Vacancy, "frontageType">,
): number {
  return 1 + streetReliance * (frontage[vacancy.frontageType] - 1);
}

function simulateUse(
  model: CityModel,
  vacancy: Vacancy,
  use: UseId,
  around: Surroundings,
): Omit<UseSimulation, "rank"> {
  const { assumptions } = model;
  const settings = assumptions.uses[use];

  /* Who can reach the door, what they spend, and who already serves them. */
  const catchment = measureCatchment(model, use, around);
  const { demand, supply } = catchment;
  const unmetSpend = Math.max(0, demand - supply);
  const servedSpend = Math.min(demand, supply);

  /* What one store here could sell, and what a full store of this size sells. */
  const leasedSqft = spaceToLease(assumptions, settings, vacancy.sqft);
  const street = streetFactor(assumptions, settings, vacancy);
  const pull = street * sizeFactor(assumptions, settings, leasedSqft);
  const unmetSales = unmetSpend * settings.unmetCapture * pull;
  const competitorSales = servedSpend * settings.competitorCapture * pull;
  const transitSales =
    passingRiders(model, vacancy) *
    settings.transitStopRate *
    settings.ticket *
    settings.daysOpen *
    street;
  const demandCeiling = unmetSales + competitorSales + transitSales;
  const spaceCeiling = leasedSqft * fullStoreSalesPsf(settings, leasedSqft);
  const base = Math.min(demandCeiling, spaceCeiling);
  const filled = ratio(base, demandCeiling);
  const unmetCaptured = unmetSales * filled;

  const visits = base / (settings.ticket * settings.daysOpen);
  const transitShare = ratio(transitSales, demandCeiling);
  const residentShare = ratio(catchment.residentDemand, demand);

  /* Rent, fit-out and payback. */
  const grossPsf = vacancy.askingRentPsf + vacancy.additionalRentPsf;
  const annualRent = grossPsf * leasedSqft;
  const rentRatio = base > 0 ? annualRent / base : Number.POSITIVE_INFINITY;
  const fitOutPsf = settings.fitOutPsf * assumptions.condition[vacancy.condition];
  const fitOutTotal = fitOutPsf * leasedSqft;
  const annualCashFlow = base * settings.marginBeforeRent - annualRent;
  const paybackMonths = annualCashFlow > 0 ? (fitOutTotal / annualCashFlow) * 12 : null;

  const tenant = { leasedSqft, revenue: base, rentRatio, paybackMonths, unmetSpend };
  const flags = findFlags(assumptions, vacancy, use, tenant);
  const viability = judge(assumptions, settings, flags, tenant);
  const fitComponents = scoreFit(assumptions, settings, {
    paybackMonths,
    unmetCaptured,
    unmetShare: ratio(unmetSpend, demand),
    rentRatio,
    unitSqft: vacancy.sqft,
    leasedSqft,
    needsApproval: vacancy.zoning.conditional.includes(use),
  });

  const revenue: UseSimulation["revenue"] = {
    low: base * settings.revenueBand.low,
    base,
    high: base * settings.revenueBand.high,
    limitedBy: demandCeiling > spaceCeiling ? "space" : "demand",
    demandCeiling,
    spaceCeiling,
  };
  const rent: UseSimulation["rent"] = {
    netPsf: vacancy.askingRentPsf,
    grossPsf,
    annual: annualRent,
    ratio: rentRatio,
    healthyLow: settings.rentRatio.low,
    healthyHigh: settings.rentRatio.high,
  };
  const fitOut = { psf: fitOutPsf, total: fitOutTotal };
  const economics = { marginBeforeRent: settings.marginBeforeRent, annualCashFlow, paybackMonths };
  const books = { leasedSqft, revenue, rent, economics, fitOut };

  return {
    vacancyId: vacancy.id,
    use,
    viability,
    flags,
    leasedSqft,
    catchment: {
      halfDistanceM: catchment.halfDistanceM,
      maxDistanceM: catchment.maxDistanceM,
      population: sum(catchment.areas.map((area) => area.population)),
      households: sum(catchment.areas.map((area) => area.households)),
      workers: sum(catchment.areas.map((area) => area.workers)),
      reachableDemand: demand,
      reachableSupply: supply,
      unmetSpend,
    },
    footTraffic: {
      total: visits,
      fromResidents: visits * (1 - transitShare) * residentShare,
      fromWorkers: visits * (1 - transitShare) * (1 - residentShare),
      fromTransit: visits * transitShare,
    },
    capture: {
      unmetCaptured,
      unmetShare: ratio(unmetCaptured, unmetSpend),
      fromCompetitors: competitorSales * filled,
      fromTransit: transitSales * filled,
    },
    revenue,
    rent,
    fitOut,
    economics,
    uplift: landlordOutcome(
      model,
      vacancy,
      use,
      leasedSqft,
      rentLimits(assumptions, vacancy, books),
    ),
    competitors: catchment.rivals
      .filter((rival) => rival.directness >= assumptions.competitors.namedFrom)
      .slice(0, assumptions.competitors.listed)
      .map(({ business, distanceM, competing }) => ({
        businessId: business.id,
        name: business.name,
        category: business.category,
        segment: business.segment,
        sizeTier: business.sizeTier,
        distanceM,
        competingCapacity: competing,
      })),
    fitScore: viability === "blocked" ? 0 : sum(fitComponents.map((component) => component.points)),
    fitComponents,
  };
}

const VIABILITY_ORDER: Record<Viability, number> = { strong: 0, workable: 1, weak: 2, blocked: 3 };

/** Best first. Types that cannot pay the asking rent are ordered by how close they come to it. */
function byFit(a: Omit<UseSimulation, "rank">, b: Omit<UseSimulation, "rank">): number {
  const closest = (result: Omit<UseSimulation, "rank">) =>
    result.viability === "weak" ? result.uplift.supportableRentPsf : 0;
  return (
    VIABILITY_ORDER[a.viability] - VIABILITY_ORDER[b.viability] ||
    closest(b) - closest(a) ||
    b.fitScore - a.fitScore ||
    b.revenue.base - a.revenue.base ||
    USE_IDS.indexOf(a.use) - USE_IDS.indexOf(b.use)
  );
}

/** Tests every business type inside one vacant storefront and picks the best. */
export function simulateVacancy(model: CityModel, vacancyId: string): VacancySimulation {
  const vacancy = model.vacancyById.get(vacancyId);
  if (!vacancy) throw new Error(`Unknown vacancy "${vacancyId}"`);
  const around = surroundings(model, vacancy);
  const uses = USE_IDS.map((use) => simulateUse(model, vacancy, use, around))
    .sort(byFit)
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
