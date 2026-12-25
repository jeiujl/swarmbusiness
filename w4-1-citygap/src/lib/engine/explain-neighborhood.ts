import { CATEGORIES, SEGMENTS, SIZE_TIER_LABELS, USES } from "../catalog";
import {
  CATEGORY_IDS,
  type CategoryId,
  type CategoryModel,
  type ExplainLine,
  type ExplainStep,
  type ExplainTable,
  type ScoreComponentId,
} from "../types";
import { annualWorkerSpend, type Assumptions } from "./assumptions";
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
  num,
  pct,
  scaledSum,
  spendingInput,
  tenth,
  usd,
} from "./explain-parts";
import { ratio, sum } from "./math";
import { measureRoom, type RoomRival } from "./missing";
import { businessCapacity } from "./supply";

export const SCORE_LABELS: Record<ScoreComponentId, string> = {
  gap: "Size of the winnable gap",
  leakage: "Spending that leaves",
  growth: "Population growth",
  vacancy: "Vacant storefronts",
  competition: "Room left by competitors",
};

const ROWS_SHOWN = 6;

/** The arithmetic behind one category in one neighborhood. */
export function explainCategory(
  model: CityModel,
  neighborhoodId: string,
  category: CategoryId,
): ExplainStep[] {
  const area = model.neighborhoodById.get(neighborhoodId);
  const row = model.neighborhoods[neighborhoodId]?.categories[category];
  if (!area || !row) return [];
  const { assumptions } = model;
  const { worker, referenceIncome } = assumptions;
  const settings = assumptions.categories[category];
  const localDemand = row.demand * row.localShare;
  const perWorker = annualWorkerSpend(assumptions);

  return [
    {
      id: "demand",
      title: "Local demand",
      formula:
        row.workerDemand > 0
          ? "Households × spending per household × income adjustment, plus people who work here × what each spends on coffee and lunch."
          : "Households × spending per household × income adjustment.",
      inputs: [
        fromData("Households", area.households, "count"),
        spendingInput("Spending per household", row, model.spendingById.get(neighborhoodId)),
        fromData("Median household income", area.medianHouseholdIncome, "money"),
        assumed("Income that leaves spending unchanged", referenceIncome, "money"),
        assumed("How strongly spending follows income", settings.incomeElasticity, "ratio"),
        ...(row.workerDemand > 0
          ? [
              fromData("People who work here", area.daytimeWorkers, "count"),
              assumed("Coffee and lunch on a day at work", worker.dailySpend, "price"),
              assumed("Workdays a year", worker.workdays, "count"),
              assumed("Workdays spent on site", worker.attendance, "percent"),
            ]
          : []),
      ],
      lines: [
        ...incomeLines("Income adjustment", row, area.medianHouseholdIncome, assumptions),
        line(
          "Residents",
          `${count(area.households)} × ${usd(row.spendPerHousehold)} × ${num(row.incomeAdjustment)}`,
          row.residentDemand,
          "money",
        ),
        ...(row.workerDemand > 0
          ? [
              line(
                "Spending per worker",
                `${cents(worker.dailySpend)} × ${count(worker.workdays)} × ${pct(worker.attendance)}`,
                perWorker,
                "price",
              ),
              line(
                "Workers",
                `${count(area.daytimeWorkers)} × ${cents(perWorker)}`,
                row.workerDemand,
                "money",
              ),
              line(
                "Local demand",
                `${usd(row.residentDemand)} + ${usd(row.workerDemand)}`,
                row.demand,
                "money",
              ),
            ]
          : []),
      ],
      result: derived("Local demand", row.demand, "money"),
    },
    {
      id: "supply",
      title: "What shops here can sell",
      formula:
        "Existing businesses × the yearly sales each can handle. That depends on its size and how its format compares with a full shop of that size.",
      inputs: [
        fromData("Existing businesses", row.businessCount, "count"),
        assumed("Sales a small business can handle", settings.capacity.small, "money"),
        assumed("Sales a medium business can handle", settings.capacity.medium, "money"),
        assumed("Sales a large business can handle", settings.capacity.large, "money"),
      ],
      ...(row.businessCount > 0
        ? { table: supplyTable(model, neighborhoodId, category) }
        : null),
      result: derived("Local supply", row.capacity, "money"),
    },
    {
      id: "captured",
      title: "What shops here win",
      formula:
        "Some spending always leaves the neighborhood. Shops win the part people spend close to home, up to what they can sell.",
      inputs: [
        derived("Local demand", row.demand, "money", "demand"),
        assumed("Share spent close to home", row.localShare, "percent"),
        derived("Local supply", row.capacity, "money", "supply"),
      ],
      lines: [
        line("Spent close to home", `${usd(row.demand)} × ${pct(row.localShare)}`, localDemand, "money"),
        line(
          "Won by shops here, the smaller of the two",
          `min(${usd(localDemand)}, ${usd(row.capacity)})`,
          row.captured,
          "money",
        ),
      ],
      result: derived("Won by shops here", row.captured, "money"),
    },
    {
      id: "gap",
      title: "Spending that leaves",
      formula:
        "Local demand − what shops here win. The winnable part is what people would spend close to home if the shops were there.",
      inputs: [
        derived("Local demand", row.demand, "money", "demand"),
        derived("Won by shops here", row.captured, "money", "captured"),
      ],
      lines: [
        line("Gap", `${usd(row.demand)} − ${usd(row.captured)}`, row.gap, "money"),
        ...(row.demand > 0
          ? [line("Leakage", `${usd(row.gap)} ÷ ${usd(row.demand)}`, row.leakage, "percent")]
          : []),
        line("Winnable spending", `${usd(localDemand)} − ${usd(row.captured)}`, row.recoverable, "money"),
        ...(localDemand > 0
          ? [
              line(
                "Winnable part of what is spent close to home",
                `${usd(row.recoverable)} ÷ ${usd(localDemand)}`,
                row.recoverable / localDemand,
                "percent",
              ),
              line(
                "Supply against demand close to home",
                `${usd(row.capacity)} ÷ ${usd(localDemand)}`,
                row.saturation,
                "percent",
              ),
            ]
          : []),
      ],
      result: derived("Leakage", row.leakage, "percent"),
    },
    explainRoom(model, neighborhoodId, row),
    {
      id: "score",
      title: `Opportunity score for ${CATEGORIES[category].phrase}`,
      formula: "Five parts, each worth a set number of points. Together they make 100.",
      inputs: [
        derived("Winnable spending", row.recoverable, "money", "gap"),
        assumed("Sales a medium business can handle", settings.capacity.medium, "money"),
        derived("Winnable part of what is spent close to home", ratio(row.recoverable, localDemand), "percent", "gap"),
        derived("Supply against demand close to home", row.saturation, "percent", "gap"),
        fromData("Population growth over five years", area.growthRate, "percent"),
        fromData("Vacant storefronts here", model.neighborhoods[neighborhoodId].vacancyCount, "count"),
      ],
      lines: scoreLines(assumptions, row, localDemand),
      result: derived("Opportunity score", row.score.total, "score"),
    },
  ];
}

/** How many new shops the winnable spending is enough for, for the business type we test. */
function explainRoom(
  { dataset, assumptions }: CityModel,
  neighborhoodId: string,
  row: CategoryModel,
): ExplainStep {
  const local = dataset.businesses.filter(
    (business) => business.neighborhoodId === neighborhoodId && business.category === row.category,
  );
  const { use, demand, rivals, served, winnable, storeSales, stores } = measureRoom(row, local, assumptions);
  const { shareOfCategory, size } = assumptions.uses[use];
  const { plural } = USES[use];
  const localDemand = row.demand * row.localShare;
  const salesPsf = storeSales / size.ideal;
  return {
    id: "room",
    title: `Room for new ${plural}`,
    formula: `What people would spend at ${plural} close to home, less what the shops here can serve of it, divided by what one full store sells. Only whole stores count as room.`,
    inputs: [
      derived("Spent close to home", localDemand, "money", "captured"),
      assumed(`Share of it spent at ${plural}`, shareOfCategory, "percent"),
      derived("Winnable spending, all shops", row.recoverable, "money", "gap"),
      assumed("Usual size", size.ideal, "sqft"),
      assumed("Sales per sq ft of a full store that size", salesPsf, "money-psf"),
    ],
    ...(rivals.length > 0 ? { table: roomTable(row.category, rivals) } : null),
    lines: [
      line(`Spent at ${plural}`, `${usd(localDemand)} × ${pct(shareOfCategory)}`, demand, "money"),
      line(
        "Left for a new shop, at most the winnable spending",
        `min(${usd(row.recoverable)}, max(0, ${usd(demand)} − ${usd(served)}))`,
        winnable,
        "money",
      ),
      line("One full store sells", `${count(size.ideal)} × ${cents(salesPsf)}`, storeSales, "money"),
      line("Stores it is enough for", `${usd(winnable)} ÷ ${usd(storeSales)}`, stores, "count"),
    ],
    result: derived("Stores it is enough for", stores, "count"),
  };
}

function roomTable(category: CategoryId, rivals: RoomRival[]): ExplainTable {
  const groups = new Map<string, { capacity: number; directness: number }>();
  for (const { business, capacity, directness } of rivals) {
    const label = business.segment ? SEGMENTS[business.segment].label : CATEGORIES[category].label;
    const group = groups.get(label);
    if (group) group.capacity += capacity;
    else groups.set(label, { capacity, directness });
  }
  return largestFirst(
    {
      rowHeading: "Shops here",
      columns: [
        { label: "Can sell", unit: "money" },
        { label: "Competes", unit: "percent" },
        { label: "Serves", unit: "money" },
      ],
      rows: [...groups].map(([label, { capacity, directness }]) => ({
        label,
        values: [capacity, directness, capacity * directness],
      })),
      totalLabel: "Served by shops here",
    },
    ROWS_SHOWN,
    (hidden) => `${hidden} other formats`,
  );
}

function scoreLines(
  { score, categories }: Assumptions,
  row: CategoryModel,
  localDemand: number,
): ExplainLine[] {
  if (row.demand === 0) return [];
  const { weights, ranges } = score;
  const medium = categories[row.category].capacity.medium;
  const sums: Record<ScoreComponentId, string> = {
    /* The range counts medium shops, so its end is that many shops' sales. */
    gap: scaledSum(
      row.recoverable,
      { from: 0, to: ranges.gap.to * medium },
      weights.gap,
      (value) => (value === row.recoverable ? usd(value) : `(${num(ranges.gap.to)} × ${usd(medium)})`),
    ),
    leakage: scaledSum(ratio(row.recoverable, localDemand), ranges.leakage, weights.leakage, pct),
    growth: scaledSum(raw(row, "growth"), ranges.growth, weights.growth, pct),
    vacancy: scaledSum(raw(row, "vacancy"), ranges.vacancy, weights.vacancy, count),
    competition: scaledSum(row.saturation, ranges.competition, weights.competition, pct),
  };
  const earnedAt: Record<ScoreComponentId, string> = {
    gap: `at ${num(ranges.gap.to)} medium shops' sales`,
    leakage: `from ${pct(ranges.leakage.to)}`,
    growth: `from ${pct(ranges.growth.to)}`,
    vacancy: `from ${count(ranges.vacancy.to)}`,
    competition: `at ${pct(ranges.competition.to)} or less, none from ${pct(ranges.competition.from)}`,
  };
  const parts = row.score.components.map(({ id, points }) =>
    line(`${SCORE_LABELS[id]}, all ${num(weights[id] * 100)} points ${earnedAt[id]}`, sums[id], points, "score"),
  );
  return [
    ...parts,
    line("Opportunity score", parts.map(({ value }) => tenth(value)).join(" + "), row.score.total, "score"),
  ];
}

function raw(row: CategoryModel, id: ScoreComponentId): number {
  return row.score.components.find((component) => component.id === id)?.raw ?? 0;
}

function supplyTable(model: CityModel, neighborhoodId: string, category: CategoryId): ExplainTable {
  const groups = new Map<string, { label: string; shops: number; each: number }>();
  for (const business of model.dataset.businesses) {
    if (business.neighborhoodId !== neighborhoodId || business.category !== category) continue;
    const format = business.segment ? SEGMENTS[business.segment].label : CATEGORIES[category].label;
    const label = `${format}, ${SIZE_TIER_LABELS[business.sizeTier].toLowerCase()}`;
    const group = groups.get(label);
    if (group) group.shops += 1;
    else groups.set(label, { label, shops: 1, each: businessCapacity(business, model.assumptions) });
  }
  return largestFirst(
    {
      rowHeading: "Format and size",
      columns: [
        { label: "Shops", unit: "count" },
        { label: "Each can sell", unit: "money" },
        { label: "Together", unit: "money" },
      ],
      rows: [...groups.values()].map(({ label, shops, each }) => ({
        label,
        values: [shops, each, shops * each],
      })),
      totalLabel: "Local supply",
    },
    ROWS_SHOWN,
    (hidden) => `${hidden} other formats`,
  );
}

/** How the seven category scores become one score for the neighborhood. */
export function explainScore(model: CityModel, neighborhoodId: string): ExplainStep[] {
  const result = model.neighborhoods[neighborhoodId];
  if (!result || result.totals.demand === 0) return [];
  const { bestCategoryWeight } = model.assumptions.score;
  const rows = CATEGORY_IDS.map((category) => {
    const { demand, score } = result.categories[category];
    const share = demand / result.totals.demand;
    return { label: CATEGORIES[category].label, score: score.total, share };
  });
  const best = rows.reduce((a, b) => (b.score > a.score ? b : a));
  const average = sum(rows.map(({ score, share }) => score * share));
  return [
    {
      id: "blend",
      title: "How the categories combine",
      formula:
        "Each category has its own score. The neighborhood takes part of it from its best category and the rest from the average, where categories people spend more on count for more.",
      inputs: [assumed("Weight of the best category", bestCategoryWeight, "percent")],
      table: {
        rowHeading: "Category",
        columns: [
          { label: "Score", unit: "score" },
          { label: "Share of spending", unit: "percent" },
          { label: "Adds", unit: "score" },
        ],
        rows: rows.map(({ label, score, share }) => ({ label, values: [score, share, score * share] })),
        total: { label: "Average", value: average },
      },
      lines: [
        line(
          `Best category, ${best.label.toLowerCase()}, with the average`,
          `${pct(bestCategoryWeight)} × ${tenth(best.score)} + ${pct(1 - bestCategoryWeight)} × ${tenth(average)}`,
          result.score.total,
          "score",
        ),
      ],
      result: derived("Opportunity score", result.score.total, "score"),
    },
  ];
}
