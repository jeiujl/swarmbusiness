import { CONDITION_LABELS, FRONTAGE_LABELS, SEGMENTS, USES } from "../catalog";
import * as format from "../format";
import type {
  ExplainInput,
  ExplainLine,
  ExplainStep,
  FitComponentId,
  UseId,
  UseSimulation,
  Vacancy,
} from "../types";
import {
  measureCatchment,
  passingRiders,
  reachFactor,
  surroundings,
  type CatchmentDetail,
} from "./catchment";
import type { CityModel } from "./city-model";
import {
  assumed,
  cents,
  count,
  derived,
  fromData,
  incomeLines,
  largestFirst,
  line,
  meters,
  num,
  pct,
  scaledSum,
  spendingInput,
  tenth,
  usd,
} from "./explain-parts";
import { leasedValuePerSqft, vacancyDiscount, vacantValuePerSqft } from "./landlord";
import { ratio, sum } from "./math";
import { fullStoreSalesPsf, sizeFactor, streetFactor } from "./storefront";
import { highestNetRent, rentLimits } from "./viability";

export const FIT_LABELS: Record<FitComponentId, string> = {
  economics: "Payback speed",
  "unmet-spend": "Unmet spending won",
  "rent-health": "Rent against sales",
  competition: "Room left by competitors",
  "space-fit": "Size and zoning",
};

const AREAS_SHOWN = 5;
const RIVALS_SHOWN = 6;

/** Everything the steps share, worked out once with the functions the simulation itself uses. */
function gather(model: CityModel, vacancy: Vacancy, result: UseSimulation) {
  const { assumptions } = model;
  const settings = assumptions.uses[result.use];
  const catchment = measureCatchment(model, result.use, surroundings(model, vacancy));
  const street = streetFactor(assumptions, settings, vacancy);
  const size = sizeFactor(assumptions, settings, result.leasedSqft);
  const riders = passingRiders(model, vacancy);
  const served = Math.min(catchment.demand, catchment.supply);
  const { unmetSpend } = result.catchment;
  return {
    model,
    assumptions,
    settings,
    category: assumptions.categories[settings.category],
    vacancy,
    result,
    catchment,
    street,
    size,
    riders,
    served,
    homeName: model.neighborhoodById.get(vacancy.neighborhoodId)?.name ?? vacancy.neighborhoodId,
    /* Before the floor space limits anything. */
    fromUnmet: unmetSpend * settings.unmetCapture * street * size,
    fromShops: served * settings.competitorCapture * street * size,
    fromTransit:
      riders * settings.transitStopRate * settings.ticket * settings.daysOpen * street,
  };
}

type Context = ReturnType<typeof gather>;

/** The arithmetic behind one business type in one storefront, in the order the model does it. */
export function explainUse(
  model: CityModel,
  vacancy: Vacancy,
  result: UseSimulation,
): ExplainStep[] {
  const context = gather(model, vacancy, result);
  return [
    explainReach(context),
    explainDemand(context),
    explainSupply(context),
    explainUnmet(context),
    explainSales(context),
    explainRevenue(context),
    explainTraffic(context),
    explainRent(context),
    explainPayback(context),
    explainLimits(context),
    explainLandlord(context),
    explainFit(context),
  ];
}

/* ------------------------------------ Demand ----------------------------------- */

function explainReach({ model, assumptions, settings, vacancy, catchment, homeName }: Context): ExplainStep {
  const { carBonus, unknownTransitScore } = assumptions.reach;
  const score = model.neighborhoodById.get(vacancy.neighborhoodId)?.transitScore;
  const transitScore = Math.min(100, Math.max(0, score ?? unknownTransitScore));
  const reach = reachFactor(model, vacancy);
  return {
    id: "reach",
    title: "How far customers come",
    formula:
      "Distance for this business type × travel factor. Where transit is weaker, more trips are by car and people come from farther away.",
    inputs: [
      score === undefined
        ? assumed("Transit score", transitScore, "count", "Out of 100. Not in the data, so the midpoint is used")
        : fromData(`Transit score, ${homeName}`, transitScore, "count", "Out of 100"),
      assumed("Extra distance where there is no transit", carBonus, "percent"),
      assumed("Interest halves over", settings.halfDistanceM, "meters"),
      assumed("Nobody comes from beyond", settings.maxDistanceM, "meters"),
    ],
    lines: [
      line("Travel factor", `1 + ${pct(carBonus)} × (1 − ${count(transitScore)} ÷ 100)`, reach, "ratio"),
      line(
        "Interest halves over",
        `${meters(settings.halfDistanceM)} × ${num(reach)}`,
        catchment.halfDistanceM,
        "meters",
      ),
      line(
        "Nobody comes from beyond",
        `${meters(settings.maxDistanceM)} × ${num(reach)}`,
        catchment.maxDistanceM,
        "meters",
      ),
    ],
    result: derived("Interest halves over", catchment.halfDistanceM, "meters"),
  };
}

function explainDemand(context: Context): ExplainStep {
  const { model, settings, category, catchment, result } = context;
  const { plural } = USES[result.use];
  const weightedWorkers = sum(catchment.areas.map((area) => area.weightedWorkers));
  const example = workOutHousehold(context);
  const hasWorkers = settings.workerSpend > 0;
  return {
    id: "demand",
    title: "Spending within reach",
    formula: `Households × what each spends at ${plural} close to home, plus people who work nearby × what each spends. Distance counts: ${format.quantity(
      catchment.halfDistanceM,
      "meters",
    )} away counts half, twice as far counts a quarter.`,
    inputs: [
      fromData("Households inside the limit", result.catchment.households, "count"),
      settings.shareOfCategory < 1
        ? assumed(`Share of the category spent at ${plural}`, settings.shareOfCategory, "percent")
        : null,
      assumed("Share spent close to home", category.localShare, "percent"),
      hasWorkers ? fromData("Workers inside the limit", result.catchment.workers, "count") : null,
      hasWorkers ? derived("The same workers, counted by distance", weightedWorkers, "count", "reach") : null,
      hasWorkers ? assumed("Spending per nearby worker", settings.workerSpend, "money") : null,
      ...example.inputs,
    ].filter((input): input is ExplainInput => input !== null),
    ...(catchment.areas.length > 0
      ? {
          table: largestFirst(
            {
              rowHeading: "Neighborhood",
              columns: [
                { label: "Households counted", unit: "count" },
                { label: "Each spends", unit: "money" },
                { label: "Spending", unit: "money" },
              ],
              rows: catchment.areas.map((area) => ({
                label: model.neighborhoodById.get(area.neighborhoodId)?.name ?? area.neighborhoodId,
                values: [area.weightedHouseholds, eachSpends(area), area.residentDemand],
              })),
              totalLabel: "Residents",
            },
            AREAS_SHOWN,
            (hidden) => `${hidden} other neighborhoods`,
          ),
        }
      : null),
    lines: [
      ...example.lines,
      ...(hasWorkers
        ? [
            line(
              "People who work nearby",
              `${count(weightedWorkers)} × ${usd(settings.workerSpend)}`,
              catchment.workerDemand,
              "money",
            ),
            line(
              "Spending within reach",
              `${usd(catchment.residentDemand)} + ${usd(catchment.workerDemand)}`,
              catchment.demand,
              "money",
            ),
          ]
        : []),
    ],
    result: derived("Spending within reach", catchment.demand, "money"),
  };
}

/** What one household spends, worked out for the storefront's own neighborhood. The others follow it. */
function workOutHousehold({
  model,
  assumptions,
  settings,
  category,
  catchment,
  vacancy,
  homeName,
}: Context): { inputs: ExplainInput[]; lines: ExplainLine[] } {
  const id = vacancy.neighborhoodId;
  const area = model.neighborhoodById.get(id);
  const row = model.neighborhoods[id]?.categories[settings.category];
  const reached = catchment.areas.find(({ neighborhoodId }) => neighborhoodId === id);
  if (!area || !row || !reached) return { inputs: [], lines: [] };
  const income = area.medianHouseholdIncome;
  return {
    inputs: [
      spendingInput(`Spending per household, ${homeName}`, row, model.spendingById.get(id)),
      fromData(`Median household income, ${homeName}`, income, "money"),
      assumed("Income that leaves spending unchanged", assumptions.referenceIncome, "money"),
      assumed("How strongly spending follows income", category.incomeElasticity, "ratio"),
    ],
    lines: [
      ...incomeLines(`Income adjustment in ${homeName}`, row, income, assumptions),
      line(
        `Each household in ${homeName}`,
        [
          usd(row.spendPerHousehold),
          num(row.incomeAdjustment),
          ...(settings.shareOfCategory < 1 ? [pct(settings.shareOfCategory)] : []),
          pct(category.localShare),
        ].join(" × "),
        eachSpends(reached),
        "money",
      ),
    ],
  };
}

function eachSpends({ residentDemand, weightedHouseholds }: CatchmentDetail["areas"][number]): number {
  return ratio(residentDemand, weightedHouseholds);
}

function explainSupply({ catchment, settings }: Context): ExplainStep {
  const { rivals, halfDistanceM } = catchment;
  const hasUnknown = rivals.some(({ business }) => !business.segment);
  const largest = rivals.reduce<(typeof rivals)[number] | undefined>(
    (best, rival) => (!best || rival.competing > best.competing ? rival : best),
    undefined,
  );
  return {
    id: "supply",
    title: "What shops here can serve",
    formula:
      "Sales each shop can handle × how directly it competes × how much of its pull reaches this address. 100% competes head to head.",
    inputs: [
      fromData("Competing shops within reach", rivals.length, "count"),
      derived("Interest halves over", halfDistanceM, "meters", "reach"),
      ...(hasUnknown
        ? [assumed("Competes, when the format is not known", settings.defaultCompetition, "percent")]
        : []),
    ],
    ...(largest
      ? {
          table: largestFirst(
            {
              rowHeading: "Shop",
              columns: [
                { label: "Can handle", unit: "money" },
                { label: "Competes", unit: "percent" },
                { label: "Reaches", unit: "percent" },
                { label: "Counted", unit: "money" },
              ],
              rows: rivals.map(({ business, distanceM, capacity, directness, proximity, competing }) => ({
                label: business.name,
                detail: `${business.segment ? `${SEGMENTS[business.segment].label}, ` : ""}${format.quantity(distanceM, "meters")}`,
                values: [capacity, directness, proximity, competing],
              })),
              totalLabel: "Together they can serve",
            },
            RIVALS_SHOWN,
            (hidden) => `${hidden} other shops`,
          ),
          lines: [
            line(
              `How much of ${largest.business.name} reaches here`,
              `0.5 ^ (${meters(largest.distanceM)} ÷ ${meters(halfDistanceM)})`,
              largest.proximity,
              "percent",
            ),
          ],
        }
      : null),
    result: derived("Shops here can serve", catchment.supply, "money"),
  };
}

function explainUnmet({ catchment, result, served }: Context): ExplainStep {
  const { demand, supply } = catchment;
  return {
    id: "unmet",
    title: "Unmet spending",
    formula:
      supply > demand
        ? "Spending within reach − what shops here serve of it. They could serve more than people spend, so nothing is unmet."
        : "Spending within reach − what shops here serve of it.",
    inputs: [
      derived("Spending within reach", demand, "money", "demand"),
      derived("Shops here can serve", supply, "money", "supply"),
    ],
    lines: [
      line(
        "Already served, the smaller of the two",
        `min(${usd(demand)}, ${usd(supply)})`,
        served,
        "money",
      ),
      line(
        "Unmet spending",
        `${usd(demand)} − ${usd(served)}`,
        result.catchment.unmetSpend,
        "money",
      ),
    ],
    result: derived("Unmet spending", result.catchment.unmetSpend, "money"),
  };
}

/* ------------------------------------- Sales ------------------------------------ */

function explainSales(context: Context): ExplainStep {
  const { assumptions, settings, vacancy, result, street, size, riders, served } = context;
  const { fromUnmet, fromShops, fromTransit } = context;
  const { nearestTransit: stop, frontageType } = vacancy;
  const frontage = assumptions.frontage[frontageType];
  const hasTransit = fromTransit > 0;
  return {
    id: "sales",
    title: "Sales that demand supports",
    formula:
      "Unmet spending this store wins, plus what it wins from shops already here, plus transit riders who stop in. A visible frontage helps, and a store below its ideal size wins less.",
    inputs: [
      derived("Unmet spending", result.catchment.unmetSpend, "money", "unmet"),
      assumed("Share of it one store wins", settings.unmetCapture, "percent"),
      derived("Spending already served", served, "money", "unmet"),
      assumed("Share won from shops here", settings.competitorCapture, "percent"),
      assumed(
        `Frontage, ${FRONTAGE_LABELS[frontageType].toLowerCase()}`,
        frontage,
        "ratio",
        frontageType === "main-street" ? undefined : "A main street unit is 1",
      ),
      assumed("How much sales depend on frontage", settings.streetReliance, "percent"),
      spaceLeased(context),
      assumed("Ideal size", settings.size.ideal, "sqft"),
      ...(hasTransit
        ? [
            fromData(`Riders a day at ${stop.name}`, stop.dailyRiders, "count"),
            fromData("Distance to the stop", stop.distanceM, "meters"),
            assumed("Riders who stop in", settings.transitStopRate, "percent"),
            assumed("Average sale", settings.ticket, "price"),
            assumed("Days open", settings.daysOpen, "count"),
          ]
        : []),
    ],
    lines: [
      line("Frontage factor", `1 + ${pct(settings.streetReliance)} × (${num(frontage)} − 1)`, street, "ratio"),
      line(
        "Size factor, 1 at the ideal size",
        `min(1, ${count(result.leasedSqft)} ÷ ${count(settings.size.ideal)}) ^ ${num(assumptions.space.smallStorePull)}`,
        size,
        "ratio",
      ),
      line(
        "From unmet spending",
        `${usd(result.catchment.unmetSpend)} × ${pct(settings.unmetCapture)} × ${num(street)} × ${num(size)}`,
        fromUnmet,
        "money",
      ),
      line(
        "From shops already here",
        `${usd(served)} × ${pct(settings.competitorCapture)} × ${num(street)} × ${num(size)}`,
        fromShops,
        "money",
      ),
      ...(hasTransit
        ? [
            line(
              `Riders passing the door, halving every ${format.quantity(assumptions.transit.halfDistanceM, "meters")}`,
              `${count(stop.dailyRiders)} × 0.5 ^ (${meters(stop.distanceM)} ÷ ${meters(assumptions.transit.halfDistanceM)})`,
              riders,
              "count",
            ),
            line(
              "From transit riders",
              `${count(riders)} × ${pct(settings.transitStopRate)} × ${cents(settings.ticket)} × ${count(settings.daysOpen)} × ${num(street)}`,
              fromTransit,
              "money",
            ),
          ]
        : []),
      line(
        "Demand supports",
        [fromUnmet, fromShops, ...(hasTransit ? [fromTransit] : [])].map(usd).join(" + "),
        result.revenue.demandCeiling,
        "money",
      ),
    ],
    result: derived("Demand supports", result.revenue.demandCeiling, "money"),
  };
}

/** The whole unit, or as much of a larger one as this type would take. */
function spaceLeased({ vacancy, result: { leasedSqft } }: Context): ExplainInput {
  return leasedSqft < vacancy.sqft
    ? assumed("Space leased", leasedSqft, "sqft", `The most this type takes. The unit has ${format.sqft(vacancy.sqft)}`)
    : fromData("Space leased", leasedSqft, "sqft");
}

function explainRevenue(context: Context): ExplainStep {
  const { settings, result, fromUnmet } = context;
  const { revenue, leasedSqft, capture } = result;
  const { salesPsf, size, revenueBand } = settings;
  const fullPsf = fullStoreSalesPsf(settings, leasedSqft);
  const between = leasedSqft > size.min && leasedSqft < size.max;
  return {
    id: "revenue",
    title: "Sales in a year",
    formula:
      "The smaller of what demand supports and what the floor space can sell. The low and high cases cover how well the store is run.",
    inputs: [
      derived("Demand supports", revenue.demandCeiling, "money", "sales"),
      spaceLeased(context),
      assumed(`Sales per sq ft of a full store at ${format.sqft(size.min)}`, salesPsf.smallest, "money-psf"),
      assumed(`Sales per sq ft of a full store at ${format.sqft(size.max)}`, salesPsf.largest, "money-psf"),
      assumed("Low case", revenueBand.low, "percent"),
      assumed("High case", revenueBand.high, "percent"),
    ],
    lines: [
      ...(between
        ? [
            line(
              "Sales per sq ft of a full store this size",
              `${cents(salesPsf.smallest)} − (${cents(salesPsf.smallest)} − ${cents(salesPsf.largest)}) × ln(${count(leasedSqft)} ÷ ${count(size.min)}) ÷ ln(${count(size.max)} ÷ ${count(size.min)})`,
              fullPsf,
              "money-psf",
            ),
          ]
        : []),
      line("The space can sell", `${count(leasedSqft)} × ${cents(fullPsf)}`, revenue.spaceCeiling, "money"),
      line(
        "Base case, the smaller of the two",
        `min(${usd(revenue.demandCeiling)}, ${usd(revenue.spaceCeiling)})`,
        revenue.base,
        "money",
      ),
      line("Low case", `${usd(revenue.base)} × ${pct(revenueBand.low)}`, revenue.low, "money"),
      line("High case", `${usd(revenue.base)} × ${pct(revenueBand.high)}`, revenue.high, "money"),
      ...(revenue.demandCeiling > 0
        ? [
            line(
              "Unmet spending won in the base case",
              `${usd(fromUnmet)} × ${usd(revenue.base)} ÷ ${usd(revenue.demandCeiling)}`,
              capture.unmetCaptured,
              "money",
            ),
          ]
        : []),
    ],
    result: derived("Base case sales", revenue.base, "money"),
  };
}

function explainTraffic({ settings, result, catchment, fromTransit }: Context): ExplainStep {
  const { footTraffic: visits, revenue } = result;
  const others = visits.total - visits.fromTransit;
  return {
    id: "traffic",
    title: "Visits a day",
    formula:
      "Base case sales ÷ average sale ÷ days open. Transit, residents and workers share the visits the way they share the spending.",
    inputs: [
      derived("Base case sales", revenue.base, "money", "revenue"),
      assumed("Average sale", settings.ticket, "price"),
      assumed("Days open", settings.daysOpen, "count"),
    ],
    lines: [
      line(
        "Visits a day",
        `${usd(revenue.base)} ÷ ${cents(settings.ticket)} ÷ ${count(settings.daysOpen)}`,
        visits.total,
        "count",
      ),
      ...(fromTransit > 0
        ? [
            line(
              "Transit riders",
              `${count(visits.total)} × ${usd(fromTransit)} ÷ ${usd(revenue.demandCeiling)}`,
              visits.fromTransit,
              "count",
            ),
            line(
              "Everyone else",
              `${count(visits.total)} − ${count(visits.fromTransit)}`,
              others,
              "count",
            ),
          ]
        : []),
      ...(catchment.demand > 0
        ? [
            line(
              "Residents",
              `${count(others)} × ${usd(catchment.residentDemand)} ÷ ${usd(catchment.demand)}`,
              visits.fromResidents,
              "count",
            ),
            line(
              "People who work nearby",
              `${count(others)} × ${usd(catchment.workerDemand)} ÷ ${usd(catchment.demand)}`,
              visits.fromWorkers,
              "count",
            ),
          ]
        : []),
    ],
    result: derived("Visits a day", visits.total, "count"),
  };
}

/* ------------------------------- Rent and payback ------------------------------- */

function explainRent(context: Context): ExplainStep {
  const { vacancy, result } = context;
  const { rent, revenue, leasedSqft } = result;
  return {
    id: "rent",
    title: "Rent as a share of sales",
    formula: "Asking rent plus additional rent × space leased, divided by base case sales.",
    inputs: [
      fromData("Asking rent per sq ft", vacancy.askingRentPsf, "money-psf"),
      fromData("Additional rent per sq ft", vacancy.additionalRentPsf, "money-psf", "Property tax, insurance and maintenance"),
      spaceLeased(context),
      derived("Base case sales", revenue.base, "money", "revenue"),
      assumed("Healthy range, bottom", rent.healthyLow, "percent"),
      assumed("Healthy range, top", rent.healthyHigh, "percent"),
    ],
    lines: [
      line(
        "Rent for the year",
        `(${cents(vacancy.askingRentPsf)} + ${cents(vacancy.additionalRentPsf)}) × ${count(leasedSqft)}`,
        rent.annual,
        "money",
      ),
      ...(revenue.base > 0
        ? [line("Share of sales", `${usd(rent.annual)} ÷ ${usd(revenue.base)}`, rent.ratio, "percent")]
        : []),
    ],
    result: derived("Share of sales", rent.ratio, "percent"),
  };
}

function explainPayback(context: Context): ExplainStep {
  const { assumptions, settings, vacancy, result } = context;
  const { fitOut, economics, rent, revenue, leasedSqft } = result;
  const { annualCashFlow: cash, marginBeforeRent, paybackMonths } = economics;
  const { condition } = vacancy;
  return {
    id: "payback",
    title: "Fit-out and payback",
    formula:
      "Fit-out ÷ the cash left each year after every cost and the rent. A unit that needs less work costs less to fit out.",
    inputs: [
      assumed("Fit-out per sq ft for a finished shell", settings.fitOutPsf, "money-psf"),
      assumed(`Condition, ${CONDITION_LABELS[condition].toLowerCase()}`, assumptions.condition[condition], "percent"),
      assumed("Cash margin before rent", marginBeforeRent, "percent", "After stock, staff and every cost except rent"),
      spaceLeased(context),
      derived("Base case sales", revenue.base, "money", "revenue"),
      derived("Rent for the year", rent.annual, "money", "rent"),
    ],
    lines: [
      line(
        "Fit-out",
        `${cents(settings.fitOutPsf)} × ${pct(assumptions.condition[condition])} × ${count(leasedSqft)}`,
        fitOut.total,
        "money",
      ),
      line(
        "Cash left in a year",
        `${usd(revenue.base)} × ${pct(marginBeforeRent)} − ${usd(rent.annual)}`,
        cash,
        "money",
      ),
      ...(paybackMonths === null
        ? []
        : [line("Payback in months", `${usd(fitOut.total)} ÷ ${usd(cash)} × 12`, paybackMonths, "months")]),
    ],
    result: derived("Payback", paybackMonths, "months"),
  };
}

function explainLimits(context: Context): ExplainStep {
  const { assumptions, settings, vacancy, result } = context;
  const { viability } = assumptions;
  const { revenue, fitOut, leasedSqft, economics, rent } = result;
  const additional = vacancy.additionalRentPsf;
  const limit = (label: string, fit: "strong" | "workable", months: number, ceiling: string) =>
    line(
      label,
      `min(${usd(revenue.base)} × ${ceiling}, ${usd(revenue.base)} × ${pct(economics.marginBeforeRent)} − ${usd(fitOut.total)} ÷ ${num(months)} × 12) ÷ ${count(leasedSqft)} − ${cents(additional)}`,
      highestNetRent(assumptions, vacancy, result, fit),
      "money-psf",
    );
  return {
    id: "limits",
    title: "Rent this business could pay",
    formula: `The highest rent that keeps its share of sales in range and repays the fit-out in time, less the additional rent. Comfortable means the healthy range and ${num(viability.strongPayback)} months. The most it could pay allows ${pct(viability.rentStretch)} of the healthy top and ${num(viability.workablePayback)} months.`,
    inputs: [
      derived("Base case sales", revenue.base, "money", "revenue"),
      derived("Fit-out", fitOut.total, "money", "payback"),
      assumed("Healthy range, top", settings.rentRatio.high, "percent"),
      assumed("Cash margin before rent", economics.marginBeforeRent, "percent"),
      spaceLeased(context),
      fromData("Additional rent per sq ft", additional, "money-psf"),
    ],
    lines: [
      limit("Comfortable", "strong", viability.strongPayback, pct(rent.healthyHigh)),
      limit(
        "The most it could pay",
        "workable",
        viability.workablePayback,
        `${pct(rent.healthyHigh)} × ${pct(viability.rentStretch)}`,
      ),
    ],
    result: derived(
      "The most it could pay per sq ft",
      highestNetRent(assumptions, vacancy, result, "workable"),
      "money-psf",
    ),
  };
}

function explainLandlord(context: Context): ExplainStep {
  const { model, assumptions, settings, vacancy, result } = context;
  const { uplift: terms } = assumptions;
  const { uplift, leasedSqft } = result;
  const asking = vacancy.askingRentPsf;
  const { comfortable, highest } = rentLimits(assumptions, vacancy, result);
  const discount = vacancyDiscount(assumptions, vacancy);
  const vacantPsf = vacantValuePerSqft(model, vacancy);
  const leasedPsf = leasedValuePerSqft(assumptions, result.use, uplift.achievableRentPsf);
  const isDivided = leasedSqft < vacancy.sqft;
  const keeps = `(1 − ${pct(terms.nonRecoverable)})`;
  const yieldWhenVacant = terms.baseCapRate + terms.vacantYieldPremium;
  const above = uplift.achievableRentPsf > asking;
  const agreed = line(
    "Rent the landlord could agree",
    above
      ? `${cents(asking)} × (1 + ${pct(terms.negotiatedShare)} × (1 − ${cents(asking)} ÷ ${cents(comfortable)}))`
      : `min(${cents(asking)}, ${cents(uplift.supportableRentPsf)})`,
    uplift.achievableRentPsf,
    "money-psf",
  );
  return {
    id: "uplift",
    title: "What filling the space does for the landlord",
    formula:
      "Value = net rent kept ÷ the yield investors expect. A tenant that can comfortably pay more lets the landlord win part of the difference. An empty unit is worth less the longer it stands empty.",
    inputs: [
      ...(above
        ? [
            derived("Comfortable rent per sq ft", comfortable, "money-psf", "limits"),
            assumed("Part of the difference a landlord wins", terms.negotiatedShare, "percent"),
          ]
        : [
            derived(
              "The most it could pay per sq ft",
              uplift.supportableRentPsf,
              "money-psf",
              "limits",
              highest < terms.lowestRentPsf ? `Below ${cents(terms.lowestRentPsf)} counts as no rent` : undefined,
            ),
          ]),
      fromData("Asking rent per sq ft", asking, "money-psf"),
      spaceLeased(context),
      fromData("Days vacant", vacancy.daysVacant, "count"),
      assumed("Value lost per year of vacancy", terms.vacancyDiscountPerYear, "percent", `At most ${pct(terms.maxVacancyDiscount)}`),
      assumed("Rent lost to costs a tenant does not cover", terms.nonRecoverable, "percent"),
      assumed("Yield while vacant", yieldWhenVacant, "percent"),
      assumed("Yield with this tenant", settings.capRate, "percent"),
      assumed("Rent-free period and commission", terms.leaseUpMonths, "months"),
    ],
    lines: [
      agreed,
      line(
        "Lost to time vacant",
        `min(${pct(terms.maxVacancyDiscount)}, ${count(vacancy.daysVacant)} ÷ 365 × ${pct(terms.vacancyDiscountPerYear)})`,
        discount,
        "percent",
      ),
      line(
        "Value per sq ft while vacant",
        `${cents(asking)} × ${keeps} × (1 − ${pct(discount)}) ÷ ${pct(yieldWhenVacant)}`,
        vacantPsf,
        "money-psf",
      ),
      line("Value while vacant", `${cents(vacantPsf)} × ${count(vacancy.sqft)}`, uplift.valueVacant, "money"),
      line(
        "Value per sq ft once leased",
        `${cents(uplift.achievableRentPsf)} × ${keeps} ÷ ${pct(settings.capRate)} − ${cents(uplift.achievableRentPsf)} × ${count(terms.leaseUpMonths)} ÷ 12`,
        leasedPsf,
        "money-psf",
      ),
      line(
        "Value once leased",
        isDivided
          ? `${cents(leasedPsf)} × ${count(leasedSqft)} + ${cents(vacantPsf)} × (${count(vacancy.sqft)} − ${count(leasedSqft)})`
          : `${cents(leasedPsf)} × ${count(leasedSqft)}`,
        uplift.valueLeased,
        "money",
      ),
      line(
        "Change in value",
        `${usd(uplift.valueLeased)} − ${usd(uplift.valueVacant)}`,
        uplift.valueUplift,
        "money",
      ),
    ],
    result: derived("Change in property value", uplift.valueUplift, "money"),
  };
}

/* ----------------------------------- Fit score ---------------------------------- */

function explainFit(context: Context): ExplainStep {
  const { assumptions, settings, result } = context;
  const { fit } = assumptions;
  const { economics, capture, catchment, rent, fitComponents, viability } = result;
  const sums: Record<FitComponentId, string> = {
    economics:
      economics.paybackMonths === null
        ? `0 × ${num(fit.weights.economics * 100)}`
        : scaledSum(
            economics.paybackMonths,
            { from: fit.payback.worst, to: fit.payback.best },
            fit.weights.economics,
            tenth,
          ),
    "unmet-spend": logSum(capture.unmetCaptured, fit.unmetSpend, fit.weights["unmet-spend"]),
    "rent-health": rentSum(context),
    competition: scaledSum(
      ratio(catchment.unmetSpend, catchment.reachableDemand),
      fit.unmetShare,
      fit.weights.competition,
      pct,
    ),
    "space-fit": spaceSum(context),
  };
  const parts: ExplainLine[] = fitComponents.map(({ id, points }) =>
    line(`${FIT_LABELS[id]}, ${pointsRule(id, context)}`, sums[id], points, "score"),
  );
  return {
    id: "fit",
    title: "Fit score",
    formula:
      viability === "blocked"
        ? "Five parts, each worth a set number of points. This business type is ruled out here, so it scores 0 whatever its parts add up to."
        : "Five parts, each worth a set number of points. Together they make 100.",
    inputs: [
      derived("Payback", economics.paybackMonths, "months", "payback"),
      derived("Unmet spending won", capture.unmetCaptured, "money", "revenue"),
      derived("Rent as a share of sales", rent.ratio, "percent", "rent"),
      derived("Unmet share of spending within reach", ratio(catchment.unmetSpend, catchment.reachableDemand), "percent", "unmet"),
      spaceLeased(context),
      assumed("Smallest size", settings.size.min, "sqft"),
      assumed("Ideal size", settings.size.ideal, "sqft"),
      assumed("Largest size", settings.size.max, "sqft"),
    ],
    lines: [
      ...parts,
      ...(viability === "blocked"
        ? []
        : [line("Fit score", parts.map(({ value }) => tenth(value)).join(" + "), result.fitScore, "score")]),
    ],
    result: derived("Fit score", result.fitScore, "score"),
  };
}

/** What earns the points of one part, for example "all 36 points at 18 months or less, none from 84". */
function pointsRule(id: FitComponentId, { assumptions: { fit }, settings, vacancy, result }: Context): string {
  const points = fit.weights[id] * 100;
  const all = `all ${num(points)} points`;
  const { low, high } = settings.rentRatio;
  switch (id) {
    case "economics":
      return `${all} at ${num(fit.payback.best)} months or less, none from ${num(fit.payback.worst)}`;
    case "unmet-spend":
      return `${all} from ${usd(fit.unmetSpend.to)}, none below ${usd(fit.unmetSpend.from)}`;
    case "rent-health":
      return `${all} at ${pct(low)} or less, ${num(points * fit.rent.atCeiling)} at ${pct(high)}, none from ${pct(high * fit.rent.zeroAt)}`;
    case "competition":
      return `${all} when ${pct(fit.unmetShare.to)} is unmet`;
    case "space-fit": {
      const rule = `${all} at the ideal size, ${num(points * fit.space.atEdge)} at the smallest and largest`;
      return vacancy.zoning.conditional.includes(result.use)
        ? `${rule}, and ${pct(fit.space.needsApproval)} of that until the zoning is approved`
        : rule;
    }
  }
}

function logSum(value: number, { from, to }: { from: number; to: number }, weight: number): string {
  const points = num(weight * 100);
  if (value <= from) return `0 × ${points}`;
  if (value >= to) return `1 × ${points}`;
  return `ln(${usd(value)} ÷ ${usd(from)}) ÷ ln(${usd(to)} ÷ ${usd(from)}) × ${points}`;
}

function rentSum({ assumptions, result }: Context): string {
  const { atCeiling, zeroAt } = assumptions.fit.rent;
  const { ratio: share, healthyLow: low, healthyHigh: high } = result.rent;
  const all = num(assumptions.fit.weights["rent-health"] * 100);
  const atTop = num(assumptions.fit.weights["rent-health"] * 100 * atCeiling);
  const none = high * zeroAt;
  if (share <= low) return `1 × ${all}`;
  if (!(share < none)) return `0 × ${all}`;
  return share <= high
    ? `${atTop} + (${all} − ${atTop}) × (${pct(high)} − ${pct(share)}) ÷ (${pct(high)} − ${pct(low)})`
    : `${atTop} × (${pct(none)} − ${pct(share)}) ÷ (${pct(none)} − ${pct(high)})`;
}

function spaceSum({ assumptions, settings, vacancy, result }: Context): string {
  const { atEdge, needsApproval } = assumptions.fit.space;
  const { size } = settings;
  const unit = vacancy.sqft;
  const all = num(assumptions.fit.weights["space-fit"] * 100);
  const least = num(assumptions.fit.weights["space-fit"] * 100 * atEdge);
  const approval = vacancy.zoning.conditional.includes(result.use) ? ` × ${pct(needsApproval)}` : "";
  if (unit < size.min) return `0 × ${all}`;
  if (result.leasedSqft < unit) return `${least} × ${count(result.leasedSqft)} ÷ ${count(unit)}${approval}`;
  if (unit > size.max) return `1 × ${least}${approval}`;
  const edge = unit < size.ideal ? size.min : size.max;
  const between = `${least} + (${all} − ${least}) × ln(${count(unit)} ÷ ${count(edge)}) ÷ ln(${count(size.ideal)} ÷ ${count(edge)})`;
  return approval ? `(${between})${approval}` : between;
}

/* --------------------------------- Without a site ------------------------------- */

/** The settings behind a business type, for methodology pages and reports. */
export function assumptionRows(
  { assumptions }: Pick<CityModel, "assumptions">,
  use: UseId,
): ExplainInput[] {
  const settings = assumptions.uses[use];
  return [
    assumed("Average sale", settings.ticket, "price"),
    assumed("Days open", settings.daysOpen, "count"),
    assumed("Ideal size", settings.size.ideal, "sqft"),
    assumed("Sales per sq ft of a full store at that size", fullStoreSalesPsf(settings, settings.size.ideal), "money-psf"),
    assumed("Cash margin before rent", settings.marginBeforeRent, "percent"),
    assumed("Fit-out per sq ft for a finished shell", settings.fitOutPsf, "money-psf"),
    assumed("Healthy rent, top of the range", settings.rentRatio.high, "percent"),
  ];
}
