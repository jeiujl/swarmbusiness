import { CATEGORIES, CONDITION_LABELS, FRONTAGE_LABELS, USES, VIABILITY_LABELS } from "../catalog";
import { simulateVacancy, type CityModel } from "../engine";
import * as format from "../format";
import { METERS_PER_UNIT } from "../geo";
import {
  CATEGORY_IDS,
  USE_IDS,
  type CategoryId,
  type SupplyStatus,
  type UseId,
  type UseSimulation,
  type Vacancy,
  type VacancySimulation,
  type Viability,
} from "../types";
import { datasetNotice } from "./notice";

/**
 * Everything the Neighborhood Opportunity Brief says, as plain JSON. The screen, the PDF, the
 * downloaded page and the API all print this object, so wording and arithmetic belong here and
 * nowhere else.
 */
export interface BriefModel {
  vacancyId: string;
  title: string;
  /** For the browser tab and the suggested name of a saved PDF. */
  documentTitle: string;
  /** Without an extension. */
  fileName: string;
  issue: BriefIssue;
  property: BriefProperty;
  verdict: BriefVerdict;
  map: BriefMap;
  comparison: BriefComparison;
  /** null when the storefront sits outside every neighborhood in the dataset. */
  neighborhood: BriefNeighborhood | null;
  /** null when no business type can open here at all. */
  landlord: BriefLandlord | null;
  assumptions: BriefAssumptions;
  notice: { dataset: string; terms: string };
}

/** A figure as printed, with the number behind it. */
export interface BriefFigure {
  text: string;
  value: number | null;
}

export interface BriefFact extends BriefFigure {
  label: string;
  /** Set in the figure typeface. Facts in words have no value. */
  numeric: boolean;
}

/** Who the copy is for. Empty fields are null and leave no blank label on the page. */
export interface BriefIssue {
  preparedFor: string | null;
  preparedBy: string | null;
  date: string | null;
  note: string | null;
}

export interface BriefProperty {
  address: string;
  /** Neighborhood, district and city. */
  place: string;
  facts: BriefFact[];
  /** What a broker would add in passing: "14 ft ceilings. Rear loading door." */
  remarks: string | null;
}

export interface BriefVerdict {
  outcome: "strong" | "workable" | "none" | "ruled-out";
  headline: string;
  /** The reasons, and every condition to settle before a lease. */
  body: string;
}

/** What the locator map shows. */
export interface BriefMap {
  width: number;
  height: number;
  /** The business type whose reach and competitors are drawn. null draws the storefront alone. */
  use: UseId | null;
  /** Distance from the storefront to the nearest edge of the picture. */
  radiusM: number;
  caption: string;
}

export interface BriefUseRow {
  use: UseId;
  label: string;
  winner: boolean;
  viability: Viability;
  viabilityLabel: string;
  fitScore: BriefFigure;
  visits: BriefFigure;
  sales: { text: string; low: number; base: number; high: number };
  unmetWon: BriefFigure;
  /** Length of the bar beside `unmetWon`, where 1 is the longest of all types. */
  unmetWonBar: number;
  rentShare: BriefFigure;
  paybackMonths: BriefFigure;
  /** Why this type cannot open here. Printed in place of the figures. */
  ruledOut: string | null;
  /** The row as one sentence, for layouts without columns. */
  line: string;
}

export interface BriefComparison {
  title: string;
  columns: Record<
    "use" | "viability" | "visits" | "sales" | "unmetWon" | "rentShare" | "paybackMonths",
    string
  >;
  /** The five core types, best first, and the winner when it is one of the extras. */
  rows: BriefUseRow[];
  extrasTitle: string;
  extras: BriefUseRow[];
  winnerLabel: string;
}

export interface BriefCategoryRow {
  category: CategoryId;
  label: string;
  demand: BriefFigure;
  captured: BriefFigure;
  winnable: BriefFigure;
  leaves: BriefFigure;
  /** Lengths on one dollar scale, where 1 is the largest demand of all categories. */
  bar: { demand: number; captured: number; winnable: number };
  status: SupplyStatus;
  /** The category the recommended business belongs to. */
  featured: boolean;
}

export interface BriefNeighborhood {
  /** What the bars show, as a sentence. */
  title: string;
  /** One sentence about the place, when the dataset has one. */
  character: string | null;
  facts: BriefFact[];
  columns: Record<"category" | "demand" | "captured" | "winnable" | "leaves", string>;
  categories: BriefCategoryRow[];
}

export interface BriefLandlord {
  /** What a lease changes, as a sentence. */
  title: string;
  /** Only when the heading and the table leave something to explain. */
  summary: string | null;
  columns: { today: string; leased: string; change: string };
  rows: { label: string; today: BriefFigure; leased: BriefFigure; change: BriefFigure }[];
}

export interface BriefAssumptions {
  title: string;
  method: string;
  facts: BriefFact[];
}

export interface BriefOptions {
  preparedFor?: string;
  preparedBy?: string;
  note?: string;
  /** Printed as the issue date. Passed in, because reports never read the clock. */
  date?: Date;
  /** Reuses a result that is already known. */
  simulation?: VacancySimulation;
}

/** Longer text would push the page past one sheet. */
export const BRIEF_NAME_LIMIT = 40;
export const BRIEF_NOTE_LIMIT = 200;

const PER_SQFT = "per sq ft";

function figure(text: string, value: number): BriefFigure {
  return { text, value: Number.isFinite(value) ? value : null };
}

function numberFact(label: string, text: string, value: number): BriefFact {
  return { label, numeric: true, ...figure(text, value) };
}

function wordFact(label: string, text: string): BriefFact {
  return { label, numeric: false, text, value: null };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function clip(text: string | undefined, limit: number): string | null {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (clean === "") return null;
  return clean.length > limit ? `${clean.slice(0, limit - 1).trimEnd()}…` : clean;
}

function share(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

const longDate = new Intl.DateTimeFormat("en-CA", { dateStyle: "long" });

function buildProperty(model: CityModel, vacancy: Vacancy): BriefProperty {
  const area = model.neighborhoodById.get(vacancy.neighborhoodId);
  const { nearestTransit: transit } = vacancy;
  const place = [area?.name, area?.district, model.dataset.city].filter(
    (part, i, all): part is string => Boolean(part) && all.indexOf(part) === i,
  );
  const totalRent = (vacancy.askingRentPsf + vacancy.additionalRentPsf) * vacancy.sqft;
  const frontage = FRONTAGE_LABELS[vacancy.frontageType];
  return {
    address: addressLine(vacancy),
    place: place.join(", "),
    facts: [
      numberFact("Size", format.sqft(vacancy.sqft), vacancy.sqft),
      numberFact(
        `Asking net rent ${PER_SQFT}`,
        format.moneyPsf(vacancy.askingRentPsf),
        vacancy.askingRentPsf,
      ),
      numberFact(
        `Additional rent ${PER_SQFT}`,
        format.moneyPsf(vacancy.additionalRentPsf),
        vacancy.additionalRentPsf,
      ),
      numberFact("Total rent a year", format.money(totalRent), totalRent),
      numberFact("Vacant for", format.days(vacancy.daysVacant), vacancy.daysVacant),
      wordFact(
        "Frontage",
        vacancy.frontageFt ? `${frontage}, ${format.integer(vacancy.frontageFt)} ft` : frontage,
      ),
      wordFact("Condition", CONDITION_LABELS[vacancy.condition]),
      ...(vacancy.previousUse ? [wordFact("Last used as", vacancy.previousUse)] : []),
      wordFact("Zoning", vacancy.zoning.code),
      wordFact(
        "Nearest transit",
        transit.mode === "none"
          ? "None within walking distance"
          : `${transit.name}, ${format.distance(transit.distanceM)}`,
      ),
    ],
    remarks: vacancy.features?.length ? `${vacancy.features.join(". ")}.` : null,
  };
}

function addressLine(vacancy: Vacancy): string {
  return vacancy.unit ? `${vacancy.address}, ${vacancy.unit}` : vacancy.address;
}

function buildVerdict(simulation: VacancySimulation): BriefVerdict {
  const { viability } = simulation.uses[0];
  const outcomes: Record<Viability, BriefVerdict["outcome"]> = {
    strong: "strong",
    workable: "workable",
    weak: "none",
    blocked: "ruled-out",
  };
  return { outcome: outcomes[viability], ...simulation.verdict };
}

/** Wide enough to hold the ring with some street around it. */
const MAP_RADIUS_M = 900;
const MAP_FRAME = { width: 204, height: 160 };

function buildMap(
  model: CityModel,
  vacancy: Vacancy,
  property: BriefProperty,
  featured: UseSimulation | null,
): BriefMap {
  if (!featured) {
    return {
      ...MAP_FRAME,
      use: null,
      radiusM: MAP_RADIUS_M,
      caption: `${property.address} and the streets around it.`,
    };
  }
  const { halfDistanceM } = featured.catchment;
  const radiusM = Math.max(MAP_RADIUS_M, halfDistanceM * 1.2);
  const showsRivals = featured.competitors.some(({ businessId }) => {
    const rival = model.businessById.get(businessId);
    return rival !== undefined && isInFrame(model, vacancy, rival, radiusM);
  });
  const { phrase, rivalPlural } = USES[featured.use];
  const ring = `${format.distance(halfDistanceM)} ring`;
  return {
    ...MAP_FRAME,
    use: featured.use,
    radiusM,
    /* Two lines under the picture at most: the page has no room for a third. */
    caption: showsRivals
      ? `Interest halves by the ${ring}. Dark marks are ${rivalPlural}.`
      : `Interest in ${phrase} halves by the ${ring}.`,
  };
}

/** The frame is wider than it is high, so its corners reach further than the radius. */
function isInFrame(
  { projection }: CityModel,
  center: Vacancy,
  place: { lng: number; lat: number },
  radiusM: number,
): boolean {
  const [u0, v0] = projection.toMap([center.lng, center.lat]);
  const [u, v] = projection.toMap([place.lng, place.lat]);
  const { width, height } = MAP_FRAME;
  const reach = radiusM / METERS_PER_UNIT / Math.min(width, height);
  return Math.abs(u - u0) <= reach * width && Math.abs(v - v0) <= reach * height;
}

function buildUseRow(
  result: UseSimulation,
  simulation: VacancySimulation,
  mostUnmetWon: number,
): BriefUseRow {
  const { revenue, economics, rent } = result;
  return {
    use: result.use,
    label: USES[result.use].label,
    winner: result.use === simulation.winner,
    viability: result.viability,
    viabilityLabel: VIABILITY_LABELS[result.viability],
    fitScore: figure(format.score(result.fitScore), result.fitScore),
    visits: figure(format.integer(result.footTraffic.total), result.footTraffic.total),
    sales: {
      text: format.moneyRange(revenue.low, revenue.high),
      low: revenue.low,
      base: revenue.base,
      high: revenue.high,
    },
    unmetWon: figure(format.money(result.capture.unmetCaptured), result.capture.unmetCaptured),
    unmetWonBar: share(result.capture.unmetCaptured, mostUnmetWon),
    rentShare: figure(format.percent(rent.ratio, 1), rent.ratio),
    paybackMonths: {
      text: format.paybackMonths(economics.paybackMonths),
      value: economics.paybackMonths,
    },
    ruledOut: result.flags.find((flag) => flag.severity === "stop")?.message ?? null,
    line: simulation.verdict.perUse.find((entry) => entry.use === result.use)?.line ?? "",
  };
}

function buildComparison(vacancy: Vacancy, simulation: VacancySimulation): BriefComparison {
  const mostUnmetWon = Math.max(...simulation.uses.map((result) => result.capture.unmetCaptured));
  const rows = simulation.uses.map((result) => buildUseRow(result, simulation, mostUnmetWon));
  const isCompared = (row: BriefUseRow) => USES[row.use].core || row.winner;
  return {
    title: `What each business could do in ${format.sqft(vacancy.sqft)}`,
    columns: {
      use: "Business type",
      viability: "Fit",
      visits: "Visits a day",
      sales: "Sales a year",
      unmetWon: "Of which unmet",
      rentShare: "Rent share",
      paybackMonths: "Payback, months",
    },
    rows: rows.filter(isCompared),
    extrasTitle: "Also tested",
    extras: rows.filter((row) => !isCompared(row)),
    winnerLabel: "Best fit",
  };
}

function buildNeighborhood(
  model: CityModel,
  vacancy: Vacancy,
  featured: UseSimulation | null,
): BriefNeighborhood | null {
  const area = model.neighborhoodById.get(vacancy.neighborhoodId);
  const result = model.neighborhoods[vacancy.neighborhoodId];
  if (!area || !result) return null;
  const { totals } = result;
  const largest = Math.max(...CATEGORY_IDS.map((category) => result.categories[category].demand));
  return {
    title: `${area.name} spends ${format.money(totals.demand)} a year and ${format.percent(
      totals.leakage,
    )} of it leaves`,
    character: area.character ?? null,
    facts: [
      numberFact("Population", format.integer(area.population), area.population),
      numberFact(
        "Median household income",
        format.money(area.medianHouseholdIncome),
        area.medianHouseholdIncome,
      ),
      numberFact("Aged 25 to 44", format.percent(area.ageMix.adult25to44), area.ageMix.adult25to44),
      numberFact("Daytime workers", format.integer(area.daytimeWorkers), area.daytimeWorkers),
      numberFact("Five-year growth", format.percentChange(area.growthRate), area.growthRate),
      numberFact("Transit score of 100", format.score(area.transitScore), area.transitScore),
      numberFact(
        "Opportunity rank",
        `${format.integer(result.rank)} of ${format.integer(model.ranking.length)}`,
        result.rank,
      ),
    ],
    columns: {
      category: "Spending a year",
      demand: "Demand",
      captured: "Captured",
      winnable: "Winnable",
      leaves: "Leaves",
    },
    categories: CATEGORY_IDS.map((category) => {
      const row = result.categories[category];
      return {
        category,
        label: CATEGORIES[category].shortLabel,
        demand: figure(format.money(row.demand), row.demand),
        captured: figure(format.money(row.captured), row.captured),
        winnable: figure(format.money(row.recoverable), row.recoverable),
        leaves: figure(format.percent(row.leakage), row.leakage),
        bar: {
          demand: share(row.demand, largest),
          captured: share(row.captured, largest),
          winnable: share(row.recoverable, largest),
        },
        status: row.status,
        featured: featured !== null && USES[featured.use].category === category,
      };
    }),
  };
}

function buildLandlord(
  vacancy: Vacancy,
  featured: UseSimulation,
  hasWinner: boolean,
): BriefLandlord {
  return hasWinner ? leaseOutcome(vacancy, featured) : rentNeeded(vacancy, featured);
}

function leaseOutcome(vacancy: Vacancy, { uplift, leasedSqft }: UseSimulation): BriefLandlord {
  const asking = vacancy.askingRentPsf;
  const rent = uplift.achievableRentPsf;
  const income = rent * leasedSqft;
  const gain = uplift.valueUplift;
  return {
    title:
      gain >= 0
        ? `For the landlord, a lease adds about ${format.money(gain)} in modeled value`
        : `For the landlord, a lease lowers the modeled value by about ${format.money(-gain)}`,
    summary:
      gain >= 0
        ? null
        : "The empty value assumes the full asking rent, which nobody is paying today.",
    columns: { today: "Empty", leased: "Leased", change: "Change" },
    rows: [
      {
        label: `Net rent ${PER_SQFT}, asking and achievable`,
        today: figure(format.moneyPsf(asking), asking),
        leased: figure(format.moneyPsf(rent), rent),
        change: figure(format.percentChange(uplift.rentUplift), uplift.rentUplift),
      },
      {
        label: "Net rent collected a year",
        today: figure(format.money(0), 0),
        leased: figure(format.money(income), income),
        change: figure(format.moneyChange(income), income),
      },
      {
        label: "Modeled property value",
        today: figure(format.money(uplift.valueVacant), uplift.valueVacant),
        leased: figure(format.money(uplift.valueLeased), uplift.valueLeased),
        change: figure(format.moneyChange(gain), gain),
      },
    ],
  };
}

/** The verdict calls anything lower a token rent, so the brief does not quote it as a way out either. */
const LOWEST_USEFUL_RENT = 5;

function rentNeeded(vacancy: Vacancy, { use, uplift, leasedSqft }: UseSimulation): BriefLandlord {
  const asking = vacancy.askingRentPsf;
  const highest = uplift.supportableRentPsf;
  const income = highest * leasedSqft;
  const columns = { today: "Empty", leased: "Leased", change: "Change" };
  if (highest < LOWEST_USEFUL_RENT) {
    const upkeep = `${format.moneyPsf(vacancy.additionalRentPsf)} ${PER_SQFT} for taxes, maintenance and insurance`;
    const tenant = capitalize(USES[use].phrase);
    return {
      title: "For the landlord, a lower rent alone does not solve this",
      summary:
        highest >= 0.01
          ? `${tenant} could pay ${format.moneyPsf(highest)} at most on top of the ${upkeep}.`
          : `${tenant} could not even cover the ${upkeep}.`,
      columns,
      rows: [],
    };
  }
  const difference = highest / asking - 1;
  return {
    title: `For the landlord, a lease at ${format.rate(highest)} brings in ${format.money(income)} a year`,
    summary: null,
    columns,
    rows: [
      {
        label: `Net rent ${PER_SQFT}, asking and highest that works`,
        today: figure(format.moneyPsf(asking), asking),
        leased: figure(format.moneyPsf(highest), highest),
        change: figure(format.percentChange(difference), difference),
      },
      {
        label: "Net rent collected a year",
        today: figure(format.money(0), 0),
        leased: figure(format.money(income), income),
        change: figure(format.moneyChange(income), income),
      },
    ],
  };
}

const METHOD =
  "Spending counts for less the farther away people are, and a new store wins only what its floor space can sell.";

function buildAssumptions(model: CityModel, featured: UseSimulation | null): BriefAssumptions {
  if (!featured) {
    return {
      title: "Smallest unit for each type",
      method: METHOD,
      facts: USE_IDS.map((use) => {
        const { min } = model.assumptions.uses[use].size;
        return numberFact(USES[use].label, format.sqft(min), min);
      }),
    };
  }
  const settings = model.assumptions.uses[featured.use];
  const { rent, fitOut, revenue, leasedSqft } = featured;
  const fullSalesPsf = revenue.spaceCeiling / leasedSqft;
  const safePayback = model.assumptions.viability.strongPayback;
  return {
    title: `Assumptions, ${USES[featured.use].label.toLowerCase()}`,
    method: METHOD,
    facts: [
      numberFact("Average purchase", format.moneyPsf(settings.ticket), settings.ticket),
      numberFact(
        "Share of unmet spending won",
        format.percent(settings.unmetCapture),
        settings.unmetCapture,
      ),
      numberFact(`Sales ${PER_SQFT} when full`, format.moneyExact(fullSalesPsf), fullSalesPsf),
      numberFact(
        "Margin before rent",
        format.percent(settings.marginBeforeRent, 1),
        settings.marginBeforeRent,
      ),
      numberFact("Healthy rent, up to", format.percent(rent.healthyHigh, 1), rent.healthyHigh),
      numberFact(`Fit-out ${PER_SQFT}`, format.moneyExact(fitOut.psf), fitOut.psf),
      numberFact("Safe payback, up to", format.payback(safePayback), safePayback),
    ],
  };
}

/** The brief for one storefront, or null when the dataset has no storefront with that id. */
export function buildBrief(
  model: CityModel,
  vacancyId: string,
  options: BriefOptions = {},
): BriefModel | null {
  const vacancy = model.vacancyById.get(vacancyId);
  if (!vacancy) return null;
  const simulation = options.simulation ?? simulateVacancy(model, vacancyId);
  /* The winner, or the type that comes closest. null when zoning or size rules out all of them. */
  const featured = simulation.uses[0].viability === "blocked" ? null : simulation.uses[0];
  const property = buildProperty(model, vacancy);
  return {
    vacancyId,
    title: "Neighborhood Opportunity Brief",
    documentTitle: `${property.address} opportunity brief`,
    fileName: `citygap-brief-${vacancyId}`,
    issue: {
      preparedFor: clip(options.preparedFor, BRIEF_NAME_LIMIT),
      preparedBy: clip(options.preparedBy, BRIEF_NAME_LIMIT),
      date: options.date ? longDate.format(options.date) : null,
      note: clip(options.note, BRIEF_NOTE_LIMIT),
    },
    property,
    verdict: buildVerdict(simulation),
    map: buildMap(model, vacancy, property, featured),
    comparison: buildComparison(vacancy, simulation),
    neighborhood: buildNeighborhood(model, vacancy, featured),
    landlord: featured ? buildLandlord(vacancy, featured, simulation.winner !== null) : null,
    assumptions: buildAssumptions(model, featured),
    notice: {
      dataset: datasetNotice(model.dataset.source),
      terms:
        "Modeled estimates for discussion, not a forecast, an appraisal or an offer to lease. Addresses are illustrative.",
    },
  };
}
