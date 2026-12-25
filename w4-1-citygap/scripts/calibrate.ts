/**
 * Prints how the model behaves across the whole city and ends with a list of checks.
 * Run it after changing data or assumptions. docs/MODEL.md explains how to read it.
 *
 *   npm run calibrate
 *   npm run calibrate -- --write-docs   also redoes the worked example in docs/MODEL.md
 */
import { readFileSync, writeFileSync } from "node:fs";
import { CATEGORIES, USES, VIABILITY_LABELS } from "../src/lib/catalog";
import {
  buildCityModel,
  buildLeaderboard,
  businessCapacity,
  competitionWith,
  simulateAllNow,
  type CityModel,
} from "../src/lib/engine";
import * as format from "../src/lib/format";
import {
  CATEGORY_IDS,
  USE_IDS,
  type SupplyStatus,
  type UseId,
  type UseSimulation,
  type VacancySimulation,
  type Viability,
} from "../src/lib/types";
import { loadDemoFromDisk } from "./load-demo";
import { MODEL_DOC, withWorkedExample } from "./model-doc";

type Simulations = Record<string, VacancySimulation>;

const PERCENTILES = [0.1, 0.25, 0.5, 0.75, 0.9];
const PERCENTILE_HEADINGS = PERCENTILES.map((p) => `p${p * 100}`);

function main(): void {
  const { dataset, geometry } = loadDemoFromDisk();
  const model = timed("Model built", () => buildCityModel(dataset, geometry));
  const simulations = timed(`${format.integer(dataset.vacancies.length)} storefronts simulated`, () =>
    simulateAllNow(model),
  );

  printCity(model);
  printCategories(model);
  printShares(model);
  printNeighborhoodScores(model);
  printBestFits(simulations);
  printSpread(simulations);
  printTopStorefronts(model, simulations);
  printChecks(model, simulations);

  if (process.argv.includes("--write-docs")) {
    writeFileSync(MODEL_DOC, withWorkedExample(readFileSync(MODEL_DOC, "utf8"), model));
    console.log("\nWrote the worked example in docs/MODEL.md.");
  }
}

/* ------------------------------------- The city ------------------------------------ */

function printCity({ dataset, summary }: CityModel): void {
  const { neighborhoods, businesses, vacancies } = dataset;
  printTable("City", ["", ""], [
    ["Neighborhoods", format.integer(neighborhoods.length)],
    ["Businesses", format.integer(businesses.length)],
    ["Vacant storefronts", format.integer(vacancies.length)],
    ["Local demand", format.money(summary.demand)],
    ["Won by shops nearby", format.money(summary.captured)],
    ["Leakage", format.percent(summary.leakage)],
    ["Winnable spending", format.money(summary.recoverable)],
  ]);
}

function printCategories(model: CityModel): void {
  const areas = Object.values(model.neighborhoods);
  printTable(
    "Categories, with leakage by neighborhood",
    ["", "Shops", "Demand", "Winnable", ...PERCENTILE_HEADINGS, "Underserved", "Balanced", "Full"],
    CATEGORY_IDS.map((category) => {
      const rows = areas.map((area) => area.categories[category]);
      const { demand, recoverable } = model.summary.byCategory[category];
      const having = (status: SupplyStatus) => rows.filter((row) => row.status === status).length;
      return [
        CATEGORIES[category].label,
        format.integer(sum(rows.map((row) => row.businessCount))),
        format.money(demand),
        format.money(recoverable),
        ...percentiles(rows.map((row) => row.leakage)).map((value) => format.percent(value)),
        ...[having("underserved"), having("balanced"), having("saturated")].map(format.integer),
      ];
    }),
  );
}

function printShares(model: CityModel): void {
  printTable(
    "Share of the category",
    ["", "Assumed", "In the data"],
    USE_IDS.map((use) => [
      USES[use].label,
      format.percent(model.assumptions.uses[use].shareOfCategory),
      format.percent(shareInData(model, use)),
    ]),
  );
}

/** The part of a category that the shops in the data would give a business type. */
function shareInData({ assumptions, dataset }: CityModel, use: UseId): number {
  const shops = dataset.businesses.filter(({ category }) => category === assumptions.uses[use].category);
  const competing = shops.map(
    (shop) => businessCapacity(shop, assumptions) * competitionWith({ assumptions }, use, shop),
  );
  return sum(competing) / sum(shops.map((shop) => businessCapacity(shop, assumptions)));
}

function printNeighborhoodScores(model: CityModel): void {
  const areas = Object.values(model.neighborhoods);
  const named = (ids: string[]) =>
    ids
      .map((id) => `${model.neighborhoodById.get(id)?.name} ${format.score(model.neighborhoods[id].score.total)}`)
      .join(", ");
  printTable(
    "Neighborhood scores",
    ["", ...PERCENTILE_HEADINGS],
    [["Opportunity score", ...percentiles(areas.map((area) => area.score.total)).map(format.score)]],
  );
  console.log(`Highest: ${named(model.ranking.slice(0, 8))}`);
  console.log(`Lowest: ${named(model.ranking.slice(-5))}`);
  console.log(`Missing most: ${tally(areas.map((area) => nameOf(area.missing[0]?.use)))}`);
}

/* ---------------------------------- The storefronts --------------------------------- */

function printBestFits(simulations: Simulations): void {
  const all = Object.values(simulations);
  const core = all.map(
    ({ uses }) => uses.find(({ use, viability }) => USES[use].core && passes(viability))?.use,
  );
  console.log(heading("Best fits"));
  console.log(`All seven types: ${tally(all.map(({ winner }) => nameOf(winner)))}`);
  console.log(`Core five only: ${tally(core.map(nameOf))}`);

  const results: Viability[] = ["strong", "workable", "weak", "blocked"];
  printTable(
    "Results by business type",
    ["", ...results.map((viability) => VIABILITY_LABELS[viability]), "Best fit"],
    USE_IDS.map((use) => {
      const own = all.flatMap(({ uses }) => uses.filter((result) => result.use === use));
      return [
        USES[use].label,
        ...results.map((viability) =>
          format.integer(own.filter((result) => result.viability === viability).length),
        ),
        format.integer(all.filter(({ winner }) => winner === use).length),
      ];
    }),
  );
}

const MEASURES: [title: string, pick: (result: UseSimulation) => number, show: (value: number) => string][] = [
  ["Visits a day", (result) => result.footTraffic.total, format.integer],
  ["Sales a year", (result) => result.revenue.base, format.money],
  ["Sales per sq ft", (result) => result.revenue.base / result.leasedSqft, format.money],
  ["Rent as a share of sales", (result) => result.rent.ratio, (value) => format.percent(value, 1)],
  ["Payback, months", (result) => result.economics.paybackMonths ?? Infinity, monthsOrNever],
  ["Rent uplift", (result) => result.uplift.rentUplift, format.percentChange],
  ["Change in property value", (result) => result.uplift.valueUplift, format.moneyChange],
  ["Fit score", (result) => result.fitScore, format.score],
];

/** Every storefront counts, except where the type is ruled out. */
function printSpread(simulations: Simulations): void {
  const open = Object.values(simulations)
    .flatMap(({ uses }) => uses)
    .filter(({ viability }) => viability !== "blocked");
  for (const [title, pick, show] of MEASURES) {
    printTable(
      title,
      ["", ...PERCENTILE_HEADINGS],
      USE_IDS.map((use) => [
        USES[use].label,
        ...percentiles(open.filter((result) => result.use === use).map(pick)).map((value) => show(value)),
      ]),
    );
  }
}

function printTopStorefronts(model: CityModel, simulations: Simulations): void {
  const best = buildLeaderboard(model, simulations).filter(({ isBestFit }) => isBestFit);
  printTable(
    "Top storefronts",
    ["", "Best fit", "Opportunity", "Size", "Sales a year", "Rent share", "Payback", "Rent uplift", "Value"],
    best.slice(0, 15).map((row) => [
      `${row.address}, ${row.neighborhoodName}`,
      USES[row.use].label,
      format.score(row.opportunity),
      format.sqft(row.leasedSqft),
      format.moneyRange(row.revenueLow, row.revenueHigh),
      format.percent(row.rentRatio, 1),
      format.paybackMonths(row.paybackMonths),
      format.percentChange(row.rentUplift),
      format.moneyChange(row.valueUplift),
    ]),
    2,
  );
}

/* --------------------------------------- Checks -------------------------------------- */

interface Check {
  /** What a broker would expect of a believable city. */
  expectation: string;
  measured: string;
  holds: boolean;
}

function printChecks(model: CityModel, simulations: Simulations): void {
  const checks = [...cityChecks(model), ...storefrontChecks(Object.values(simulations))];
  printTable(
    "Checks",
    ["", "", ""],
    checks.map(({ expectation, measured, holds }) => [holds ? "ok" : "look", expectation, measured]),
    3,
  );
}

function cityChecks(model: CityModel): Check[] {
  const areas = Object.values(model.neighborhoods);
  const alike = CATEGORY_IDS.flatMap((category) =>
    (["underserved", "saturated"] as const).map((status) => ({
      category,
      status,
      share: areas.filter((area) => area.categories[category].status === status).length / areas.length,
    })),
  ).reduce((a, b) => (b.share > a.share ? b : a));
  const furthest = USE_IDS.map((use) => ({
    use,
    difference: Math.abs(shareInData(model, use) - model.assumptions.uses[use].shareOfCategory),
  })).reduce((a, b) => (b.difference > a.difference ? b : a));
  return [
    {
      expectation: "No category is short, or full, in more than 90% of neighborhoods",
      measured: `${CATEGORIES[alike.category].label} ${alike.status === "underserved" ? "short" : "full"} in ${format.percent(alike.share)}`,
      holds: alike.share <= 0.9,
    },
    {
      expectation: "Assumed shares of a category are within 10 points of the data",
      measured: `${USES[furthest.use].label} ${format.score(furthest.difference * 100)} points apart`,
      holds: furthest.difference <= 0.1,
    },
  ];
}

function storefrontChecks(all: VacancySimulation[]): Check[] {
  const shareOf = (matching: VacancySimulation[]) => matching.length / all.length;
  const wins = USE_IDS.map((use) => ({ use, share: shareOf(all.filter(({ winner }) => winner === use)) })).sort(
    (a, b) => b.share - a.share,
  );
  const [most, least] = [wins[0], wins[wins.length - 1]];
  const without = shareOf(all.filter(({ winner }) => winner === null));
  const won = all.filter(({ winner }) => winner !== null);
  const strong = won.filter(({ uses }) => uses[0].viability === "strong").length / won.length;
  return [
    {
      expectation: "No business type is the best fit in more than 35% of storefronts",
      measured: `${USES[most.use].label} ${format.percent(most.share)}`,
      holds: most.share <= 0.35,
    },
    {
      expectation: "Every business type is the best fit in at least 3%",
      measured: `${USES[least.use].label} ${format.percent(least.share)}`,
      holds: least.share >= 0.03,
    },
    {
      expectation: "Nothing works in 5% to 25% of storefronts",
      measured: format.percent(without),
      holds: without >= 0.05 && without <= 0.25,
    },
    {
      expectation: "Of the best fits, 40% to 85% are strong",
      measured: format.percent(strong),
      holds: strong >= 0.4 && strong <= 0.85,
    },
    ...demoCheck(all),
  ];
}

/** The storefront people are shown first has to tell the same story after every change. */
function demoCheck(all: VacancySimulation[]): Check[] {
  const demo = all.find(({ vacancyId }) => vacancyId === "2950-dundas-st-w");
  if (!demo) return [];
  const result = (use: UseId) => demo.uses.find((entry) => entry.use === use)!;
  const [grocery, gym, coffee] = [result("grocery"), result("gym"), result("coffee")];
  return [
    {
      expectation: "At 2950 Dundas St W a grocery is strong, a gym works and a coffee shop is weak",
      measured: [grocery, gym, coffee].map(({ viability }) => VIABILITY_LABELS[viability].toLowerCase()).join(", "),
      holds:
        demo.winner === "grocery" &&
        grocery.viability === "strong" &&
        passes(gym.viability) &&
        coffee.viability === "weak",
    },
  ];
}

/* -------------------------------------- Helpers -------------------------------------- */

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const passes = (viability: Viability) => viability === "strong" || viability === "workable";
const nameOf = (use: UseId | null | undefined) => (use ? USES[use].label : "None");
const heading = (title: string) => `\n${title}\n${"-".repeat(title.length)}`;

function monthsOrNever(months: number): string {
  return format.paybackMonths(Number.isFinite(months) ? months : null);
}

function percentiles(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  return PERCENTILES.map((p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? NaN);
}

/** "Gym 24, Pharmacy 19": each name with how often it occurs, most often first. */
function tally(names: string[]): string {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => `${name} ${count}`)
    .join(", ");
}

function timed<T>(label: string, run: () => T): T {
  const started = performance.now();
  const result = run();
  console.log(`${label} in ${format.integer(performance.now() - started)} ms`);
  return result;
}

/** Text on the left, then figures lined up on the right. */
function printTable(title: string, headings: string[], rows: string[][], textColumns = 1): void {
  const widths = headings.map((text, i) => Math.max(text.length, ...rows.map((row) => row[i].length)));
  const line = (cells: string[]) =>
    cells
      .map((cell, i) => (i < textColumns ? cell.padEnd(widths[i]) : cell.padStart(widths[i])))
      .join("  ")
      .trimEnd();
  console.log(heading(title));
  if (headings.some((text) => text !== "")) console.log(line(headings));
  for (const row of rows) console.log(line(row));
}

main();
