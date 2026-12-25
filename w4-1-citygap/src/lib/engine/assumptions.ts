import type {
  CategoryId,
  FitComponentId,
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
 * retail broker would recognise, not taken from an official source.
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
  size: { min: number; ideal: number; max: number };
  /** Highest annual sales per square foot the format can handle. */
  maxSalesPsf: number;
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
  };
  transit: {
    /** Pass-by traffic halves over this distance from the stop. */
    halfDistanceM: number;
    maxDistanceM: number;
  };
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
  };
  fit: {
    weights: Record<FitComponentId, number>;
    /** Payback in months: full points at `best`, none at `worst`. */
    payback: { best: number; worst: number };
    /** Unmet spend won in a year, scaled by its logarithm. */
    unmetSpend: { from: number; to: number };
    /** Share of reachable demand nobody serves yet. */
    unmetShare: { from: number; to: number };
    /** Scores at or above these are "strong" and "workable". */
    strongAt: number;
    workableAt: number;
  };
  /** Multiplier on the fit-out budget. */
  condition: Record<UnitCondition, number>;
  uplift: {
    /** Share of the distance to supportable rent a landlord can negotiate. */
    negotiatedShare: number;
    minRentChange: number;
    maxRentChange: number;
    /** Yield for a building with no particular tenant. */
    baseCapRate: number;
    /** Extra yield an investor wants while the unit is empty. */
    vacantYieldPremium: number;
    /** Value lost per year of vacancy, up to the cap. */
    vacancyDiscountPerYear: number;
    maxVacancyDiscount: number;
    /** Share of rent lost to non-recoverable costs. */
    nonRecoverable: number;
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
      size: { min: 450, ideal: 1_250, max: 2_400 },
      maxSalesPsf: 860,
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
      size: { min: 2_800, ideal: 6_500, max: 16_000 },
      maxSalesPsf: 235,
      marginBeforeRent: 0.42,
      fitOutPsf: 118,
      rentRatio: { low: 0.15, high: 0.27 },
      capRate: 0.067,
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
      unmetCapture: 0.3,
      competitorCapture: 0.03,
      size: { min: 1_800, ideal: 9_000, max: 20_000 },
      maxSalesPsf: 880,
      marginBeforeRent: 0.108,
      fitOutPsf: 185,
      rentRatio: { low: 0.03, high: 0.062 },
      capRate: 0.059,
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
      unmetCapture: 0.17,
      competitorCapture: 0.04,
      size: { min: 900, ideal: 2_200, max: 5_000 },
      maxSalesPsf: 760,
      marginBeforeRent: 0.21,
      fitOutPsf: 245,
      rentRatio: { low: 0.06, high: 0.11 },
      capRate: 0.061,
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
      size: { min: 900, ideal: 1_900, max: 3_600 },
      maxSalesPsf: 330,
      marginBeforeRent: 0.5,
      fitOutPsf: 215,
      rentRatio: { low: 0.15, high: 0.26 },
      capRate: 0.069,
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
      unmetCapture: 0.46,
      competitorCapture: 0.05,
      size: { min: 1_100, ideal: 3_200, max: 9_000 },
      maxSalesPsf: 1_100,
      marginBeforeRent: 0.108,
      fitOutPsf: 155,
      rentRatio: { low: 0.03, high: 0.06 },
      capRate: 0.059,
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
      size: { min: 2_400, ideal: 5_200, max: 10_000 },
      maxSalesPsf: 330,
      marginBeforeRent: 0.29,
      fitOutPsf: 170,
      rentRatio: { low: 0.1, high: 0.18 },
      capRate: 0.062,
      revenueBand: { low: 0.86, high: 1.12 },
      competesWith: { daycare: 1, preschool: 0.8, "after-school": 0.4 },
      defaultCompetition: 0.85,
    },
  },

  reach: { carBonus: 0.9 },
  transit: { halfDistanceM: 140, maxDistanceM: 700 },

  score: {
    weights: { gap: 0.3, leakage: 0.25, growth: 0.15, vacancy: 0.1, competition: 0.2 },
    ranges: {
      gap: { from: 0, to: 3 },
      leakage: { from: 0, to: 0.8 },
      growth: { from: 0, to: 0.18 },
      vacancy: { from: 0, to: 4 },
      competition: { from: 1.3, to: 0.3 },
    },
  },

  fit: {
    weights: {
      economics: 0.36,
      "unmet-spend": 0.24,
      "rent-health": 0.16,
      competition: 0.14,
      "space-fit": 0.1,
    },
    payback: { best: 18, worst: 96 },
    unmetSpend: { from: 150_000, to: 9_000_000 },
    unmetShare: { from: 0, to: 0.65 },
    strongAt: 66,
    workableAt: 42,
  },

  condition: { shell: 1.18, "vanilla-box": 1, "second-generation": 0.76, turnkey: 0.55 },

  uplift: {
    negotiatedShare: 0.5,
    minRentChange: -0.2,
    maxRentChange: 0.25,
    baseCapRate: 0.064,
    vacantYieldPremium: 0.005,
    vacancyDiscountPerYear: 0.06,
    maxVacancyDiscount: 0.2,
    nonRecoverable: 0.04,
  },

  opportunity: { fitWeight: 0.7 },
};

/** Coffee, lunch and snacks per worker per year. */
export function annualWorkerSpend(assumptions: Assumptions = ASSUMPTIONS): number {
  const { dailySpend, workdays, attendance } = assumptions.worker;
  return dailySpend * workdays * attendance;
}
