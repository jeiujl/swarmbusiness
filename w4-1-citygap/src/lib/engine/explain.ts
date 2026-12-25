import { CATEGORIES, USES } from "../catalog";
import type {
  CategoryId,
  ExplainInput,
  ExplainStep,
  UseId,
  UseSimulation,
  ValueUnit,
  Vacancy,
} from "../types";
import { annualWorkerSpend } from "./assumptions";
import type { CityModel } from "./city-model";
import { passingRiders } from "./storefront";

function input(
  label: string,
  value: ExplainInput["value"],
  unit: ValueUnit,
  source: ExplainInput["source"],
  note?: string,
): ExplainInput {
  return note === undefined ? { label, value, unit, source } : { label, value, unit, source, note };
}

/** The arithmetic behind one category in one neighborhood. */
export function explainCategory(
  model: CityModel,
  neighborhoodId: string,
  category: CategoryId,
): ExplainStep[] {
  const area = model.neighborhoodById.get(neighborhoodId);
  const result = model.neighborhoods[neighborhoodId]?.categories[category];
  if (!area || !result) return [];
  const settings = model.assumptions.categories[category];
  const steps: ExplainStep[] = [
    {
      id: "demand",
      title: "Local demand",
      formula:
        result.workerDemand > 0
          ? "Households × spend per household × income adjustment + worker spending"
          : "Households × spend per household × income adjustment",
      inputs: [
        input("Households", area.households, "count", "dataset"),
        input("Spend per household", result.spendPerHousehold, "money", "dataset"),
        input("Income adjustment", result.incomeAdjustment, "ratio", "derived"),
        ...(result.workerDemand > 0
          ? [
              input("Daytime workers", area.daytimeWorkers, "count", "dataset"),
              input(
                "Coffee and lunch per worker",
                annualWorkerSpend(model.assumptions),
                "money",
                "assumption",
              ),
            ]
          : []),
      ],
      result: input("Demand", result.demand, "money", "derived"),
    },
    {
      id: "supply",
      title: "Local supply",
      formula: "Existing businesses × sales each can handle, by size and format",
      inputs: [
        input("Small", result.countBySize.small, "count", "dataset"),
        input("Medium", result.countBySize.medium, "count", "dataset"),
        input("Large", result.countBySize.large, "count", "dataset"),
        input("Sales for a medium business", settings.capacity.medium, "money", "assumption"),
      ],
      result: input("Capacity", result.capacity, "money", "derived"),
    },
    {
      id: "captured",
      title: "Captured locally",
      formula: "The smaller of capacity and demand × share people spend close to home",
      inputs: [
        input("Capacity", result.capacity, "money", "derived"),
        input("Demand", result.demand, "money", "derived"),
        input("Share spent close to home", result.localShare, "percent", "assumption"),
      ],
      result: input("Captured", result.captured, "money", "derived"),
    },
    {
      id: "gap",
      title: "Gap and leakage",
      formula: "Gap = demand − captured. Leakage = gap ÷ demand",
      inputs: [
        input("Demand", result.demand, "money", "derived"),
        input("Captured", result.captured, "money", "derived"),
        input("Gap", result.gap, "money", "derived"),
        input("Winnable part of the gap", result.recoverable, "money", "derived"),
      ],
      result: input("Leakage", result.leakage, "percent", "derived"),
    },
    {
      id: "score",
      title: `Opportunity score for ${CATEGORIES[category].phrase}`,
      formula: "Five inputs, each scaled 0 to 1, multiplied by its weight and added up",
      inputs: result.score.components.map((component) =>
        input(SCORE_LABELS[component.id], component.points, "score", "derived"),
      ),
      result: input("Score", result.score.total, "score", "derived"),
    },
  ];
  return steps;
}

export const SCORE_LABELS = {
  gap: "Size of the winnable gap",
  leakage: "Spending that leaves",
  growth: "Population growth",
  vacancy: "Vacant units available",
  competition: "Room left by competitors",
} as const;

export const FIT_LABELS = {
  economics: "Payback speed",
  "unmet-spend": "Unmet spend won",
  "rent-health": "Rent against sales",
  competition: "Room left by competitors",
  "space-fit": "Size and zoning fit",
} as const;

/** The arithmetic behind one business type in one storefront. */
export function explainUse(
  model: CityModel,
  vacancy: Vacancy,
  result: UseSimulation,
): ExplainStep[] {
  const settings = model.assumptions.uses[result.use];
  const category = model.assumptions.categories[settings.category];
  const { uplift } = model.assumptions;
  const { catchment, revenue, rent, fitOut, economics } = result;
  return [
    {
      id: "demand",
      title: "Spending within reach",
      formula: `Resident and worker spending on ${USES[result.use].plural}, halved for every ${Math.round(catchment.halfDistanceM)} m of distance`,
      inputs: [
        input("People in the catchment", catchment.population, "count", "dataset"),
        input("Workers in the catchment", catchment.workers, "count", "dataset"),
        input("Distance limit", catchment.maxDistanceM, "meters", "assumption"),
        input(
          `Share of ${CATEGORIES[settings.category].phrase} spending`,
          settings.shareOfCategory,
          "percent",
          "assumption",
        ),
        input("Share spent close to home", category.localShare, "percent", "assumption"),
        input("Annual spend per nearby worker", settings.workerSpend, "money", "assumption"),
      ],
      result: input("Reachable demand", catchment.reachableDemand, "money", "derived"),
    },
    {
      id: "supply",
      title: "What competitors already serve",
      formula: "Each competitor's capacity × how directly it competes, reduced by distance",
      inputs: [
        input("Reachable demand", catchment.reachableDemand, "money", "derived"),
        input("Reachable supply", catchment.reachableSupply, "money", "derived"),
      ],
      result: input("Unmet spend", catchment.unmetSpend, "money", "derived"),
    },
    {
      id: "revenue",
      title: "Annual revenue",
      formula: "The smaller of what demand supports and what the floor space can sell",
      inputs: [
        input("Share of unmet spend one store wins", settings.unmetCapture, "percent", "assumption"),
        input("Share won from competitors", settings.competitorCapture, "percent", "assumption"),
        input("Transit riders passing the door", passingRiders(model, vacancy), "count", "derived"),
        input("Riders who stop in", settings.transitStopRate, "percent", "assumption"),
        input("Demand supports", revenue.demandCeiling, "money", "derived"),
        input("Leased space", result.leasedSqft, "sqft", "dataset"),
        input("Highest sales per sq ft", settings.maxSalesPsf, "money-psf", "assumption"),
        input("Floor space supports", revenue.spaceCeiling, "money", "derived"),
      ],
      result: input("Base revenue", revenue.base, "money", "derived"),
    },
    {
      id: "traffic",
      title: "Daily foot traffic",
      formula: "Base revenue ÷ average ticket ÷ days open",
      inputs: [
        input("Average ticket", settings.ticket, "price", "assumption"),
        input("Days open", settings.daysOpen, "count", "assumption"),
        input("From residents", result.footTraffic.fromResidents, "count", "derived"),
        input("From workers", result.footTraffic.fromWorkers, "count", "derived"),
        input("From transit", result.footTraffic.fromTransit, "count", "derived"),
      ],
      result: input("Visits per day", result.footTraffic.total, "count", "derived"),
    },
    {
      id: "rent",
      title: "Rent against sales",
      formula: "(Net rent + additional rent) × leased space ÷ base revenue",
      inputs: [
        input("Net asking rent", rent.netPsf, "money-psf", "dataset"),
        input("Additional rent", rent.grossPsf - rent.netPsf, "money-psf", "dataset"),
        input("Annual rent", rent.annual, "money", "derived"),
        input("Healthy ceiling", rent.healthyHigh, "percent", "assumption"),
      ],
      result: input("Rent-to-revenue", rent.ratio, "percent", "derived"),
    },
    {
      id: "payback",
      title: "Payback",
      formula: "Fit-out ÷ (base revenue × margin before rent − rent) × 12",
      inputs: [
        input("Fit-out per sq ft", fitOut.psf, "money-psf", "assumption"),
        input("Fit-out", fitOut.total, "money", "derived"),
        input("Margin before rent", economics.marginBeforeRent, "percent", "assumption"),
        input("Annual cash after rent", economics.annualCashFlow, "money", "derived"),
      ],
      result: input("Payback", economics.paybackMonths, "months", "derived"),
    },
    {
      id: "uplift",
      title: "Rent and property value",
      formula:
        "Landlords can negotiate part of the difference between asking rent and the rent this use supports. Value = net rent ÷ yield",
      inputs: [
        input("Rent this use supports", result.uplift.supportableRentPsf, "money-psf", "derived"),
        input("Share a landlord can negotiate", uplift.negotiatedShare, "percent", "assumption"),
        input("Achievable rent", result.uplift.achievableRentPsf, "money-psf", "derived"),
        input("Yield when leased", settings.capRate, "percent", "assumption"),
        input("Value while vacant", result.uplift.valueVacant, "money", "derived"),
        input("Value once leased", result.uplift.valueLeased, "money", "derived"),
      ],
      result: input("Change in property value", result.uplift.valueUplift, "money", "derived"),
    },
    {
      id: "fit",
      title: "Fit score",
      formula: "Five inputs, each scaled 0 to 1, multiplied by its weight and added up",
      inputs: result.fitComponents.map((component) =>
        input(FIT_LABELS[component.id], component.points, "score", "derived"),
      ),
      result: input("Fit score", result.fitScore, "score", "derived"),
    },
  ];
}

/** Formula lines that do not depend on a storefront, for methodology pages and reports. */
export function assumptionRows(
  model: Pick<CityModel, "assumptions">,
  use: UseId,
): ExplainInput[] {
  const settings = model.assumptions.uses[use];
  return [
    input("Average ticket", settings.ticket, "price", "assumption"),
    input("Days open", settings.daysOpen, "count", "assumption"),
    input("Highest sales per sq ft", settings.maxSalesPsf, "money-psf", "assumption"),
    input("Margin before rent", settings.marginBeforeRent, "percent", "assumption"),
    input("Fit-out per sq ft", settings.fitOutPsf, "money-psf", "assumption"),
    input("Healthy rent ceiling", settings.rentRatio.high, "percent", "assumption"),
  ];
}
