import type {
  CategoryId,
  FitComponentId,
  FrontageType,
  ScoreComponentId,
  SegmentId,
  SizeTier,
  UnitCondition,
  UseId,
} from "../types";

/**
 * Every setting the model uses. Nothing in the engine hides a number anywhere else.
 *
 * These are modeled planning assumptions for a demo. They are set to land in the range a Toronto
 * retail broker would recognize, not taken from an official source.
 */

export interface CategoryAssumptions {
  /** Used when a neighborhood has no spending row. Annual dollars per household. */
  defaultSpend: number;
  /** How strongly spending follows income. 0.5 means 10% more income buys about 5% more. */
  incomeElasticity: number;
  /** Share of spending that would stay in the neighborhood if the shops were there. */
  localShare: number;
  /** Annual sales a business of each size can handle. */
  capacity: Record<SizeTier, number>;
}

export interface UseAssumptions {
  category: CategoryId;
  /** Share of the category's spending this business type competes for. */
  shareOfCategory: number;
  /** Interest halves over this distance, where transit is excellent. */
  halfDistanceM: number;
  /** Nobody comes from further than this. */
  maxDistanceM: number;
  /** Annual spend per person who works nearby. */
  workerSpend: number;
  /** Share of transit riders passing the door who stop in. */
  transitStopRate: number;
  /** Average revenue per visit. */
  ticket: number;
  daysOpen: number;
  /** Share of unmet nearby spending one new store can win. */
  unmetCapture: number;
  /** Share of spending at existing competitors one new store can win over. */
  competitorCapture: number;
  /** How much sales depend on being seen from the street. 1 counts the frontage in full, 0 ignores it. */
  streetReliance: number;
  size: { min: number; ideal: number; max: number };
  /** Annual sales per square foot when the store is full, at its smallest and its largest size. */
  salesPsf: { smallest: number; largest: number };
  /** Cash margin after every cost except rent. */
  marginBeforeRent: number;
  /** Build-out cost per square foot for a finished shell. */
  fitOutPsf: number;
  /** Healthy range for total rent as a share of sales. */
  rentRatio: { low: number; high: number };
  /** Yield an investor expects from a building leased to this type of tenant. */
  capRate: number;
  /** Low and high cases as multiples of base revenue. */
  revenueBand: { low: number; high: number };
  /** How directly each kind of existing business competes. 1 is head to head. */
  competesWith: Partial<Record<SegmentId, number>>;
  /** Used for a business whose segment is unknown. */
  defaultCompetition: number;
}

export interface Assumptions {
  /** Median household income that leaves spending unchanged. */
  referenceIncome: number;
  /** Spending never moves outside this range because of income. */
  incomeAdjustmentBounds: { min: number; max: number };
  worker: {
    /** Coffee, lunch and snacks per worker on a day at work. */
    dailySpend: number;
    workdays: number;
    /** Share of workdays spent on site. */
    attendance: number;
  };
  categories: Record<CategoryId, CategoryAssumptions>;
  /** Sales relative to a full-format business of the same size tier. */
  segmentCapacity: Record<SegmentId, number>;
  uses: Record<UseId, UseAssumptions>;
  reach: {
    /** Extra distance people cover where transit is absent and most trips are by car. */
    carBonus: number;
    /** Used for a storefront whose neighborhood is not in the dataset. */
    unknownTransitScore: number;
  };
  /** Walk-in sales compared with a unit in the middle of a main street. */
  frontage: Record<FrontageType, number>;
  transit: {
    /** Pass-by traffic halves over this distance from the stop. */
    halfDistanceM: number;
    maxDistanceM: number;
  };
  /** Supply as a multiple of local demand: below the first is underserved, above the second is full. */
  supply: { underservedBelow: number; fullAbove: number };
  score: {
    weights: Record<ScoreComponentId, number>;
    /**
     * Inputs at `from` earn nothing, inputs at `to` earn full points.
     * gap: how many average local businesses the recoverable gap would support.
     * leakage: share of local spending that leaves, above what always leaves.
     * growth: five-year population growth. vacancy: vacant units in the neighborhood.
     * competition: supply as a multiple of local demand, so lower is better.
     */
    ranges: Record<ScoreComponentId, { from: number; to: number }>;
    /** Weight of the best category in the neighborhood score. The rest is the average by demand. */
    bestCategoryWeight: number;
  };
  /** The written rules behind "strong", "workable", "weak" and "ruled out". */
  viability: {
    /** Months to repay the fit-out: strong at or below the first, workable at or below the second. */
    strongPayback: number;
    workablePayback: number;
    /** Workable allows rent up to this multiple of the healthy ceiling. Strong allows none above it. */
    rentStretch: number;
  };
  /** How the size of the unit changes what a business can do there. */
  space: {
    /**
     * A store smaller than its ideal size wins less: its shares of spending are multiplied by
     * (size ÷ ideal size) to this power. 0.5 means a quarter of the space wins half as much.
     */
    smallStorePull: number;
    /** The tenant still takes the whole unit when it is no more than this multiple of its largest size. */
    absorbUpTo: number;
    /** A business that would fill less than this share of the unit is ruled out. */
    minShare: number;
  };
  fit: {
    weights: Record<FitComponentId, number>;
    /** Payback in months: full points at `best`, none at `worst`. */
    payback: { best: number; worst: number };
    /** Unmet spending won in a year, scaled by its logarithm. */
    unmetSpend: { from: number; to: number };
    /** Share of reachable demand nobody serves yet. */
    unmetShare: { from: number; to: number };
    /** Full points at the bottom of the healthy range, `atCeiling` at its top, none at `zeroAt` times the top. */
    rent: { atCeiling: number; zeroAt: number };
    /**
     * Full points at the ideal size, `atEdge` at the smallest and largest. When the unit must be
     * divided, `atEdge` times the share it would fill. `needsApproval` multiplies all of it.
     */
    space: { atEdge: number; needsApproval: number };
  };
  competitors: {
    /** Only businesses that compete at least this directly are named as competitors. All of them count. */
    namedFrom: number;
    /** How many are named, closest first. */
    listed: number;
  };
  /** Multiplier on the fit-out budget. */
  condition: Record<UnitCondition, number>;
  uplift: {
    /**
     * When a tenant could comfortably pay more than the asking rent, the rent rises by this share of
     * the part it leaves unused: 0.25 × (1 − asking ÷ comfortable rent). It can never rise further.
     */
    negotiatedShare: number;
    /** A net rent below this counts as no rent at all. */
    lowestRentPsf: number;
    /** The lowest net rent worth proposing. The app does not quote less than this as a way out. */
    tokenRentPsf: number;
    /** Yield for a building with no particular tenant. */
    baseCapRate: number;
    /** Extra yield an investor wants while the unit is empty. */
    vacantYieldPremium: number;
    /** Value lost per year of vacancy, up to the cap. */
    vacancyDiscountPerYear: number;
    maxVacancyDiscount: number;
    /** Share of rent lost to non-recoverable costs. */
    nonRecoverable: number;
    /** Rent-free fit-out period and leasing commission, in months of net rent. */
    leaseUpMonths: number;
  };
  opportunity: {
    /** Weight of the storefront's fit score in the citywide ranking. The rest is the neighborhood score. */
    fitWeight: number;
  };
}

export const ASSUMPTIONS: Assumptions = {
  referenceIncome: 84_000,
  incomeAdjustmentBounds: { min: 0.72, max: 1.55 },

  worker: { dailySpend: 11.5, workdays: 230, attendance: 0.62 },

  categories: {
    groceries: {
      defaultSpend: 8_200,
      incomeElasticity: 0.32,
      localShare: 0.88,
      capacity: { small: 3_200_000, medium: 16_000_000, large: 42_000_000 },
    },
    restaurants: {
      defaultSpend: 3_400,
      incomeElasticity: 0.72,
      localShare: 0.35,
      capacity: { small: 1_200_000, medium: 3_000_000, large: 7_000_000 },
    },
    fitness: {
      defaultSpend: 760,
      incomeElasticity: 0.85,
      localShare: 0.68,
      capacity: { small: 800_000, medium: 2_400_000, large: 5_600_000 },
    },
    clinics: {
      defaultSpend: 1_650,
      incomeElasticity: 0.6,
      localShare: 0.62,
      capacity: { small: 1_100_000, medium: 3_000_000, large: 6_500_000 },
    },
    laundry: {
      defaultSpend: 640,
      incomeElasticity: -0.15,
      localShare: 0.7,
      capacity: { small: 650_000, medium: 1_500_000, large: 3_000_000 },
    },
    pharmacy: {
      defaultSpend: 1_150,
      incomeElasticity: 0.18,
      localShare: 0.8,
      capacity: { small: 2_100_000, medium: 4_800_000, large: 8_600_000 },
    },
    childcare: {
      defaultSpend: 1_180,
      incomeElasticity: 0.4,
      localShare: 0.74,
      capacity: { small: 1_000_000, medium: 2_200_000, large: 4_200_000 },
    },
  },

  segmentCapacity: {
    supermarket: 1,
    "small-grocer": 1,
    greengrocer: 0.75,
    "specialty-food": 0.55,
    convenience: 0.4,
    cafe: 0.45,
    "bakery-cafe": 0.55,
    restaurant: 1,
    takeout: 0.75,
    bar: 1.05,
    gym: 1,
    studio: 0.55,
    "martial-arts": 0.45,
    recreation: 1.05,
    medical: 1.1,
    dental: 1.15,
    physio: 0.85,
    optical: 0.8,
    salon: 0.6,
    barber: 0.4,
    spa: 0.7,
    laundromat: 1,
    "dry-cleaner": 0.95,
    tailor: 0.45,
    repair: 0.6,
    pharmacy: 1,
    daycare: 1,
    preschool: 0.75,
    "after-school": 0.55,
  },

  uses: {
    coffee: {
      category: "restaurants",
      shareOfCategory: 0.17,
      halfDistanceM: 260,
      maxDistanceM: 1_000,
      workerSpend: 430,
      transitStopRate: 0.0045,
      ticket: 8.25,
      daysOpen: 360,
      unmetCapture: 0.27,
      competitorCapture: 0.07,
      streetReliance: 1,
      size: { min: 450, ideal: 1_250, max: 2_400 },
      salesPsf: { smallest: 1_050, largest: 620 },
      marginBeforeRent: 0.26,
      fitOutPsf: 225,
      rentRatio: { low: 0.08, high: 0.14 },
      capRate: 0.065,
      revenueBand: { low: 0.78, high: 1.24 },
      competesWith: { cafe: 1, "bakery-cafe": 0.75, takeout: 0.1, restaurant: 0.06 },
      defaultCompetition: 0.25,
    },
    gym: {
      category: "fitness",
      shareOfCategory: 0.65,
      halfDistanceM: 620,
      maxDistanceM: 2_600,
      workerSpend: 42,
      transitStopRate: 0.0006,
      ticket: 7.4,
      daysOpen: 360,
      unmetCapture: 0.32,
      competitorCapture: 0.06,
      streetReliance: 0.3,
      size: { min: 2_800, ideal: 6_500, max: 16_000 },
      salesPsf: { smallest: 235, largest: 125 },
      marginBeforeRent: 0.42,
      fitOutPsf: 118,
      rentRatio: { low: 0.15, high: 0.27 },
      capRate: 0.066,
      revenueBand: { low: 0.8, high: 1.22 },
      competesWith: { gym: 1, studio: 0.55, "martial-arts": 0.3, recreation: 0.35 },
      defaultCompetition: 0.6,
    },
    grocery: {
      category: "groceries",
      shareOfCategory: 1,
      halfDistanceM: 560,
      maxDistanceM: 2_200,
      workerSpend: 190,
      transitStopRate: 0.0012,
      ticket: 28.5,
      daysOpen: 362,
      unmetCapture: 0.28,
      competitorCapture: 0.035,
      streetReliance: 0.5,
      size: { min: 1_800, ideal: 9_000, max: 20_000 },
      salesPsf: { smallest: 980, largest: 740 },
      marginBeforeRent: 0.118,
      fitOutPsf: 175,
      rentRatio: { low: 0.03, high: 0.062 },
      capRate: 0.061,
      revenueBand: { low: 0.84, high: 1.16 },
      competesWith: {
        supermarket: 1,
        "small-grocer": 1,
        greengrocer: 0.85,
        "specialty-food": 0.55,
        convenience: 0.45,
      },
      defaultCompetition: 0.9,
    },
    clinic: {
      category: "clinics",
      shareOfCategory: 0.62,
      halfDistanceM: 820,
      maxDistanceM: 3_200,
      workerSpend: 58,
      transitStopRate: 0.0002,
      ticket: 96,
      daysOpen: 270,
      unmetCapture: 0.15,
      competitorCapture: 0.04,
      streetReliance: 0.25,
      size: { min: 900, ideal: 2_200, max: 5_000 },
      salesPsf: { smallest: 760, largest: 540 },
      marginBeforeRent: 0.21,
      fitOutPsf: 245,
      rentRatio: { low: 0.06, high: 0.11 },
      capRate: 0.062,
      revenueBand: { low: 0.8, high: 1.2 },
      competesWith: { medical: 0.7, dental: 0.9, physio: 1, optical: 0.7, spa: 0.15 },
      defaultCompetition: 0.45,
    },
    laundromat: {
      category: "laundry",
      shareOfCategory: 0.56,
      halfDistanceM: 380,
      maxDistanceM: 1_500,
      workerSpend: 0,
      transitStopRate: 0.0001,
      ticket: 13.5,
      daysOpen: 364,
      unmetCapture: 0.6,
      competitorCapture: 0.08,
      streetReliance: 0.4,
      size: { min: 900, ideal: 1_900, max: 3_600 },
      salesPsf: { smallest: 320, largest: 220 },
      marginBeforeRent: 0.5,
      fitOutPsf: 215,
      rentRatio: { low: 0.15, high: 0.26 },
      capRate: 0.067,
      revenueBand: { low: 0.84, high: 1.18 },
      competesWith: { laundromat: 1, "dry-cleaner": 0.25 },
      defaultCompetition: 0.45,
    },
    pharmacy: {
      category: "pharmacy",
      shareOfCategory: 1,
      halfDistanceM: 480,
      maxDistanceM: 1_900,
      workerSpend: 64,
      transitStopRate: 0.0007,
      ticket: 39,
      daysOpen: 358,
      unmetCapture: 0.5,
      competitorCapture: 0.06,
      streetReliance: 0.6,
      size: { min: 1_100, ideal: 3_200, max: 9_000 },
      salesPsf: { smallest: 1_150, largest: 800 },
      marginBeforeRent: 0.115,
      fitOutPsf: 155,
      rentRatio: { low: 0.03, high: 0.06 },
      capRate: 0.061,
      revenueBand: { low: 0.84, high: 1.15 },
      competesWith: { pharmacy: 1 },
      defaultCompetition: 1,
    },
    childcare: {
      category: "childcare",
      shareOfCategory: 0.9,
      halfDistanceM: 640,
      maxDistanceM: 2_600,
      workerSpend: 36,
      transitStopRate: 0,
      ticket: 74,
      daysOpen: 250,
      unmetCapture: 0.33,
      competitorCapture: 0.04,
      streetReliance: 0.1,
      size: { min: 2_400, ideal: 5_200, max: 10_000 },
      salesPsf: { smallest: 250, largest: 235 },
      marginBeforeRent: 0.31,
      fitOutPsf: 170,
      rentRatio: { low: 0.1, high: 0.19 },
      capRate: 0.062,
      revenueBand: { low: 0.86, high: 1.12 },
      competesWith: { daycare: 1, preschool: 0.8, "after-school": 0.4 },
      defaultCompetition: 0.85,
    },
  },

  reach: { carBonus: 0.9, unknownTransitScore: 50 },
  frontage: {
    corner: 1.1,
    "main-street": 1,
    "side-street": 0.78,
    "condo-podium": 0.92,
    plaza: 0.96,
    mall: 1.04,
    "transit-concourse": 1.1,
    standalone: 1,
  },
  transit: { halfDistanceM: 140, maxDistanceM: 700 },

  supply: { underservedBelow: 0.7, fullAbove: 1.05 },

  score: {
    weights: { gap: 0.3, leakage: 0.25, growth: 0.15, vacancy: 0.1, competition: 0.2 },
    ranges: {
      gap: { from: 0, to: 3 },
      leakage: { from: 0, to: 0.8 },
      growth: { from: 0, to: 0.18 },
      vacancy: { from: 0, to: 4 },
      competition: { from: 1.3, to: 0.3 },
    },
    bestCategoryWeight: 0.5,
  },

  viability: { strongPayback: 48, workablePayback: 84, rentStretch: 1.25 },
  space: { smallStorePull: 0.5, absorbUpTo: 1.15, minShare: 0.2 },

  fit: {
    weights: {
      economics: 0.36,
      "unmet-spend": 0.24,
      "rent-health": 0.16,
      competition: 0.14,
      "space-fit": 0.1,
    },
    payback: { best: 18, worst: 84 },
    unmetSpend: { from: 150_000, to: 9_000_000 },
    unmetShare: { from: 0, to: 0.65 },
    rent: { atCeiling: 0.5, zeroAt: 1.5 },
    space: { atEdge: 0.45, needsApproval: 0.5 },
  },

  competitors: { namedFrom: 0.3, listed: 8 },

  condition: { shell: 1.18, "vanilla-box": 1, "second-generation": 0.76, turnkey: 0.55 },

  uplift: {
    negotiatedShare: 0.25,
    lowestRentPsf: 1,
    tokenRentPsf: 5,
    baseCapRate: 0.064,
    vacantYieldPremium: 0.01,
    vacancyDiscountPerYear: 0.06,
    maxVacancyDiscount: 0.2,
    nonRecoverable: 0.04,
    leaseUpMonths: 9,
  },

  opportunity: { fitWeight: 0.7 },
};

/** Coffee, lunch and snacks per worker per year. */
export function annualWorkerSpend(assumptions: Assumptions = ASSUMPTIONS): number {
  const { dailySpend, workdays, attendance } = assumptions.worker;
  return dailySpend * workdays * attendance;
}
