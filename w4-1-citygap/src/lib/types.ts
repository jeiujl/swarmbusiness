/**
 * Shared contracts. Every layer of CityGap (data, engine, map, reports, API)
 * speaks these types, so change them deliberately.
 *
 * Money is Canadian dollars per year unless a name says otherwise.
 * Shares, rates and percentages are fractions (0.36 means 36%).
 */

/** Longitude and latitude in WGS84 degrees. */
export type LngLat = [lng: number, lat: number];

/** A position on the map sheet, in map units. See `lib/geo/projection`. */
export type MapPoint = [u: number, v: number];

/* -------------------------------------------------------------------------- */
/* Vocabulary                                                                 */
/* -------------------------------------------------------------------------- */

/** Household spending categories. */
export const CATEGORY_IDS = [
  "groceries",
  "restaurants",
  "fitness",
  "clinics",
  "laundry",
  "pharmacy",
  "childcare",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** Business types the storefront simulator can test. The first five are the core comparison. */
export const USE_IDS = [
  "coffee",
  "gym",
  "grocery",
  "clinic",
  "laundromat",
  "pharmacy",
  "childcare",
] as const;
export type UseId = (typeof USE_IDS)[number];

export const SIZE_TIERS = ["small", "medium", "large"] as const;
export type SizeTier = (typeof SIZE_TIERS)[number];

/** What a business actually is, within its category. Drives who competes with whom. */
export const SEGMENT_IDS = [
  "supermarket",
  "small-grocer",
  "greengrocer",
  "specialty-food",
  "convenience",
  "cafe",
  "bakery-cafe",
  "restaurant",
  "takeout",
  "bar",
  "gym",
  "studio",
  "martial-arts",
  "recreation",
  "medical",
  "dental",
  "physio",
  "optical",
  "salon",
  "barber",
  "spa",
  "laundromat",
  "dry-cleaner",
  "tailor",
  "repair",
  "pharmacy",
  "daycare",
  "preschool",
  "after-school",
] as const;
export type SegmentId = (typeof SEGMENT_IDS)[number];

export const FRONTAGE_TYPES = [
  "corner",
  "main-street",
  "side-street",
  "condo-podium",
  "plaza",
  "mall",
  "transit-concourse",
  "standalone",
] as const;
export type FrontageType = (typeof FRONTAGE_TYPES)[number];

/** How ready the unit is for a new tenant. Scales the fit-out budget. */
export const UNIT_CONDITIONS = ["shell", "vanilla-box", "second-generation", "turnkey"] as const;
export type UnitCondition = (typeof UNIT_CONDITIONS)[number];

export const TRANSIT_MODES = ["rail", "streetcar", "bus", "none"] as const;
export type TransitMode = (typeof TRANSIT_MODES)[number];

/* -------------------------------------------------------------------------- */
/* Dataset                                                                    */
/* -------------------------------------------------------------------------- */

export interface AgeMix {
  under15: number;
  youth15to24: number;
  adult25to44: number;
  adult45to64: number;
  senior65plus: number;
}

export interface Neighborhood {
  id: string;
  name: string;
  /** Broad part of the city, used to group long lists. */
  district: string;
  centroid: LngLat;
  areaSqKm: number;
  population: number;
  households: number;
  /** Median household income before tax. */
  medianHouseholdIncome: number;
  /** Shares of population. They sum to 1. */
  ageMix: AgeMix;
  /** People per household. */
  householdSize: number;
  /** People who work in the neighborhood on a typical weekday. */
  daytimeWorkers: number;
  /** 0 (car dependent) to 100 (several frequent lines within a short walk). */
  transitScore: number;
  /** Modeled five-year population growth. */
  growthRate: number;
  /** Share of households that rent. */
  renterShare?: number;
  /** Share of households with one person. */
  onePersonShare?: number;
  /** One sentence about the place, written for a leasing conversation. */
  character?: string;
}

/** Annual dollars per household before the income adjustment. */
export interface SpendingProfile {
  neighborhoodId: string;
  perHousehold: Record<CategoryId, number>;
}

export interface Business {
  id: string;
  name: string;
  category: CategoryId;
  /** Missing on imports that only carry a category. */
  segment?: SegmentId;
  sizeTier: SizeTier;
  neighborhoodId: string;
  lat: number;
  lng: number;
  address?: string;
}

export interface NearestTransit {
  name: string;
  mode: TransitMode;
  /** Line numbers or route names that stop here. */
  lines: string[];
  distanceM: number;
  /** Modeled daily boardings and alightings at the stop. */
  dailyRiders: number;
}

export interface Zoning {
  /** For example "CR 3.0 (c2.0; r2.5)". */
  code: string;
  note: string;
  /** Uses the zoning does not allow. */
  prohibited: UseId[];
  /** Uses that need a minor variance or another approval first. */
  conditional: UseId[];
}

export interface Vacancy {
  id: string;
  address: string;
  /** Unit or suite, when the building has several. */
  unit?: string;
  neighborhoodId: string;
  lat: number;
  lng: number;
  sqft: number;
  /** Net asking rent, dollars per square foot per year. */
  askingRentPsf: number;
  /** Taxes, maintenance and insurance, dollars per square foot per year. */
  additionalRentPsf: number;
  frontageType: FrontageType;
  frontageFt?: number;
  condition: UnitCondition;
  zoning: Zoning;
  daysVacant: number;
  nearestTransit: NearestTransit;
  previousUse?: string;
  /** Short facts a broker would mention, such as "14 ft ceilings". */
  features?: string[];
}

export const TABLE_IDS = ["neighborhoods", "spending", "businesses", "vacancies"] as const;
export type TableId = (typeof TABLE_IDS)[number];

export interface DatasetSource {
  kind: "demo" | "import";
  /** Shown in the badge when `kind` is "import". */
  filename?: string;
  /** Tables that came from a file or were left empty by it. The others are still modeled demo data. */
  importedTables?: TableId[];
  /** The files behind each imported table. */
  tableFiles?: Partial<Record<TableId, string[]>>;
  /** ISO timestamp. */
  importedAt?: string;
}

export interface Dataset {
  id: string;
  city: string;
  source: DatasetSource;
  neighborhoods: Neighborhood[];
  spending: SpendingProfile[];
  businesses: Business[];
  vacancies: Vacancy[];
}

/** Shape and sample points for one neighborhood. Kept apart from the dataset so imports can omit it. */
export interface AreaGeometry {
  id: string;
  /** Polygons, each a list of rings, each a list of points. */
  boundary: LngLat[][][];
  /** Best place for a label and the radius of clear space around it, in map units. */
  label: [u: number, v: number, radius: number];
  /** Sample points where residents live, in map units. Usually 48, never assume it. */
  residents: MapPoint[];
  /** "derived" when only a centroid and an area were supplied. */
  origin: "open-data" | "derived";
}

export type GeometryIndex = Record<string, AreaGeometry>;

/* -------------------------------------------------------------------------- */
/* Neighborhood model                                                         */
/* -------------------------------------------------------------------------- */

export type SupplyStatus = "underserved" | "balanced" | "saturated";

export const SCORE_COMPONENTS = [
  "gap",
  "leakage",
  "growth",
  "vacancy",
  "competition",
] as const;
export type ScoreComponentId = (typeof SCORE_COMPONENTS)[number];

export interface ScoreComponent {
  id: ScoreComponentId;
  /** The input before scaling, in its own unit. */
  raw: number;
  /** 0 to 1 after scaling against a fixed reference range. */
  scaled: number;
  weight: number;
  /** scaled × weight × 100. The components add up to the score. */
  points: number;
}

export interface OpportunityScore {
  /** 0 to 100. */
  total: number;
  components: ScoreComponent[];
}

export interface CategoryModel {
  category: CategoryId;
  spendPerHousehold: number;
  incomeAdjustment: number;
  residentDemand: number;
  workerDemand: number;
  /** residentDemand + workerDemand. */
  demand: number;
  businessCount: number;
  countBySize: Record<SizeTier, number>;
  /** What local businesses could sell in a year. */
  capacity: number;
  /** Share of demand people would realistically spend close to home. */
  localShare: number;
  /** min(capacity, demand × localShare). */
  captured: number;
  /** demand − captured. */
  gap: number;
  /** gap ÷ demand. */
  leakage: number;
  /** The part of the gap a new local business could win: demand × localShare − captured. */
  recoverable: number;
  /** capacity ÷ (demand × localShare). Above 1 means more shops than local demand. */
  saturation: number;
  status: SupplyStatus;
  score: OpportunityScore;
}

export interface MissingBusiness {
  use: UseId;
  category: CategoryId;
  /** Winnable spending this business type competes for. At most the category's own. */
  recoverable: number;
  /** Full stores of the usual size that spending is enough for. 0 when only a smaller one fits. */
  stores: number;
  leakage: number;
  score: number;
  reason: string;
}

export interface NeighborhoodModel {
  id: string;
  categories: Record<CategoryId, CategoryModel>;
  totals: {
    demand: number;
    captured: number;
    gap: number;
    recoverable: number;
    capacity: number;
    leakage: number;
  };
  vacancyCount: number;
  vacantSqft: number;
  businessCount: number;
  /** Half the best category score, half the demand-weighted average. */
  score: OpportunityScore;
  /** 1 is the strongest opportunity in the city. */
  rank: number;
  /** Those with room for the most stores first. */
  missing: MissingBusiness[];
}

/* -------------------------------------------------------------------------- */
/* Vacancy simulation                                                         */
/* -------------------------------------------------------------------------- */

/**
 * strong: passes every test at the asking rent. workable: could sign at the asking rent, with
 * conditions. weak: cannot pay the asking rent. blocked: zoning or size rules it out.
 */
export type Viability = "strong" | "workable" | "weak" | "blocked";

export interface SimulationFlag {
  code: string;
  severity: "info" | "caution" | "stop";
  message: string;
}

export interface Competitor {
  businessId: string;
  name: string;
  category: CategoryId;
  segment?: SegmentId;
  sizeTier: SizeTier;
  distanceM: number;
  /** Sales this business can take from the same catchment. */
  competingCapacity: number;
}

export interface FootTraffic {
  /** Projected visits per open day at base revenue. */
  total: number;
  fromResidents: number;
  fromWorkers: number;
  fromTransit: number;
}

export interface Catchment {
  /** Distance over which willingness to visit halves. */
  halfDistanceM: number;
  /** Nothing beyond this distance counts. */
  maxDistanceM: number;
  /** People living inside maxDistanceM, unweighted. */
  population: number;
  households: number;
  workers: number;
  /** Resident and worker spend within reach, weighted by distance. */
  reachableDemand: number;
  /** What competitors within reach can already absorb, weighted by distance. */
  reachableSupply: number;
  /** max(0, reachableDemand − reachableSupply). */
  unmetSpend: number;
}

export type LimitingFactor = "demand" | "space";

export interface UseSimulation {
  vacancyId: string;
  use: UseId;
  /** 1 is the best fit for this space. */
  rank: number;
  viability: Viability;
  flags: SimulationFlag[];
  /** Space the use would lease. Smaller than the unit when it only needs part of it. */
  leasedSqft: number;
  catchment: Catchment;
  footTraffic: FootTraffic;
  capture: {
    /** Dollars of unmet spend won at base revenue. */
    unmetCaptured: number;
    /** unmetCaptured ÷ catchment.unmetSpend. */
    unmetShare: number;
    /** Dollars won from existing competitors. */
    fromCompetitors: number;
    /** Dollars from transit riders passing by. */
    fromTransit: number;
  };
  revenue: {
    low: number;
    base: number;
    high: number;
    limitedBy: LimitingFactor;
    /** What demand alone would support. */
    demandCeiling: number;
    /** What the floor space can sell. */
    spaceCeiling: number;
  };
  rent: {
    netPsf: number;
    grossPsf: number;
    annual: number;
    /** annual ÷ revenue.base. */
    ratio: number;
    healthyLow: number;
    healthyHigh: number;
  };
  fitOut: {
    psf: number;
    total: number;
  };
  economics: {
    marginBeforeRent: number;
    /** revenue.base × marginBeforeRent − rent.annual. */
    annualCashFlow: number;
    /** null when the business never pays back its fit-out. */
    paybackMonths: number | null;
  };
  uplift: {
    /** The highest net rent at which this business type still works. 0 when no rent is low enough. */
    supportableRentPsf: number;
    /** Net rent a landlord could realistically achieve with this business type. */
    achievableRentPsf: number;
    /** achievableRentPsf ÷ asking − 1. */
    rentUplift: number;
    valueVacant: number;
    valueLeased: number;
    /** valueLeased − valueVacant. */
    valueUplift: number;
    capRate: number;
  };
  /** Direct competitors, closest first. Others still count toward reachableSupply. */
  competitors: Competitor[];
  /** 0 to 100. Ranks uses inside one storefront and storefronts across the city. */
  fitScore: number;
  fitComponents: FitComponent[];
}

export const FIT_COMPONENT_IDS = [
  "economics",
  "unmet-spend",
  "rent-health",
  "competition",
  "space-fit",
] as const;
export type FitComponentId = (typeof FIT_COMPONENT_IDS)[number];

export interface FitComponent {
  id: FitComponentId;
  raw: number;
  scaled: number;
  weight: number;
  points: number;
}

export interface Verdict {
  /** One sentence a broker can read out loud. */
  headline: string;
  /** Two to four sentences with the numbers behind the headline. */
  body: string;
  /** One line per use, in rank order. */
  perUse: { use: UseId; line: string }[];
}

export interface VacancySimulation {
  vacancyId: string;
  /** Every use, best fit first. */
  uses: UseSimulation[];
  /** null when nothing works at the asking rent. */
  winner: UseId | null;
  verdict: Verdict;
}

/* -------------------------------------------------------------------------- */
/* Explainability                                                             */
/* -------------------------------------------------------------------------- */

export type ValueUnit =
  | "money"
  /** Dollars and cents, for one visit or one item. */
  | "price"
  | "money-psf"
  | "percent"
  | "ratio"
  | "count"
  | "sqft"
  | "meters"
  | "months"
  | "score"
  | "text";

export interface ExplainInput {
  label: string;
  value: number | string | null;
  unit: ValueUnit;
  /** dataset: read from a table. assumption: a model setting. derived: an earlier step. */
  source: "dataset" | "assumption" | "derived";
  /** For a derived number: the id of the step that works it out. */
  step?: string;
  /** Where the number comes from, when it is not obvious. */
  note?: string;
}

/** One sum with its numbers filled in, so anyone can redo it. */
export interface ExplainLine {
  label: string;
  /** What to type into a calculator, for example "($38.50 + $14.50) × 9,600". */
  worked: string;
  value: number;
  unit: ValueUnit;
}

/** The rows behind a total, largest first, with the small ones added together at the end. */
export interface ExplainTable {
  /** One per value. The label column has its own heading. */
  rowHeading: string;
  columns: { label: string; unit: ValueUnit }[];
  rows: { label: string; detail?: string; values: (number | null)[] }[];
  /** What the last column adds up to. */
  total: { label: string; value: number };
}

export interface ExplainStep {
  id: string;
  title: string;
  /** Plain-language formula, for example "Visits × average ticket × days open". */
  formula: string;
  inputs: ExplainInput[];
  table?: ExplainTable;
  lines?: ExplainLine[];
  result: ExplainInput;
}

/* -------------------------------------------------------------------------- */
/* Citywide ranking                                                           */
/* -------------------------------------------------------------------------- */

/** One vacancy paired with one business type. */
export interface LeaderboardRow {
  /** 1 is the best pair in the current run. */
  rank: number;
  vacancyId: string;
  use: UseId;
  /** True when this is the best use for the vacancy. */
  isBestFit: boolean;
  address: string;
  neighborhoodId: string;
  neighborhoodName: string;
  district: string;
  sqft: number;
  leasedSqft: number;
  askingRentPsf: number;
  daysVacant: number;
  frontageType: FrontageType;
  viability: Viability;
  fitScore: number;
  /** Neighborhood opportunity score, 0 to 100. */
  neighborhoodScore: number;
  /** fitScore weighted 70%, neighborhoodScore 30%. The default sort. */
  opportunity: number;
  unmetSpend: number;
  unmetCaptured: number;
  dailyVisits: number;
  revenueLow: number;
  revenueBase: number;
  revenueHigh: number;
  rentRatio: number;
  fitOutCost: number;
  paybackMonths: number | null;
  rentUplift: number;
  valueUplift: number;
}
