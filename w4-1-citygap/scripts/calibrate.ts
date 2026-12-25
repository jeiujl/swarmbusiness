/** Prints how the model behaves across the whole city. Run it after changing data or assumptions. */
import { buildCityModel, buildLeaderboard, simulateAllNow } from "../src/lib/engine";
import * as format from "../src/lib/format";
import { CATEGORY_IDS, USE_IDS, type UseSimulation } from "../src/lib/types";
import { loadDemoFromDisk } from "./load-demo";

const quantile = (values: number[], q: number) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length === 0 ? NaN : sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
};
const spread = (values: number[], show: (value: number) => string) =>
  [0.1, 0.25, 0.5, 0.75, 0.9].map((q) => show(quantile(values, q)).padStart(9)).join("");
const count = <T,>(items: T[], key: (item: T) => string) => {
  const counts: Record<string, number> = {};
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ");
};

const { dataset, geometry } = loadDemoFromDisk();
let started = performance.now();
const model = buildCityModel(dataset, geometry);
const buildMs = performance.now() - started;
started = performance.now();
const simulations = simulateAllNow(model);
const simulateMs = performance.now() - started;
const all = Object.values(simulations);
const areas = Object.values(model.neighborhoods);

console.log(`Model built in ${buildMs.toFixed(0)} ms, ${all.length} storefronts in ${simulateMs.toFixed(0)} ms`);
console.log(`\nCITY  demand ${format.money(model.summary.demand)}, captured ${format.money(model.summary.captured)}, leakage ${format.percent(model.summary.leakage)}, winnable ${format.money(model.summary.recoverable)}`);

console.log("\nCATEGORY        shops  demand   winnable | leakage 10/25/50/75/90              | under/bal/sat");
for (const category of CATEGORY_IDS) {
  const rows = areas.map((area) => area.categories[category]);
  const totals = model.summary.byCategory[category];
  console.log(
    category.padEnd(14),
    String(rows.reduce((sum, row) => sum + row.businessCount, 0)).padStart(6),
    format.money(totals.demand).padStart(8),
    format.money(totals.recoverable).padStart(9),
    "|",
    spread(rows.map((row) => row.leakage), (v) => format.percent(v)),
    "|",
    ["underserved", "balanced", "saturated"].map((s) => rows.filter((row) => row.status === s).length).join("/"),
  );
}

console.log("\nUSE           share of category: assumed / implied by the shops in the data");
for (const use of USE_IDS) {
  const settings = model.assumptions.uses[use];
  const placed = model.placed.filter(({ business }) => business.category === settings.category);
  const direct = placed.reduce((sum, { business, capacity }) => sum + capacity * (business.segment ? (settings.competesWith[business.segment] ?? 0) : settings.defaultCompetition), 0);
  const total = placed.reduce((sum, { capacity }) => sum + capacity, 0);
  console.log(use.padEnd(14), settings.shareOfCategory.toFixed(2), "/", (direct / total).toFixed(2));
}

console.log("\nNEIGHBORHOOD SCORE ", spread(areas.map((area) => area.score.total), format.score));
console.log("Top:", model.ranking.slice(0, 10).map((id) => `${model.neighborhoodById.get(id)!.name} ${format.score(model.neighborhoods[id].score.total)}`).join(", "));
console.log("Bottom:", model.ranking.slice(-6).map((id) => `${model.neighborhoodById.get(id)!.name} ${format.score(model.neighborhoods[id].score.total)}`).join(", "));
console.log("Best missing use:", count(areas, (area) => area.missing[0]?.use ?? "none"));

console.log("\nWINNERS ", count(all, (simulation) => simulation.winner ?? "none"));
console.log("Core five only:", count(all, (s) => s.uses.find((u) => u.use !== "pharmacy" && u.use !== "childcare" && u.viability !== "blocked" && u.viability !== "weak")?.use ?? "none"));
console.log("Winner viability:", count(all, (s) => s.uses[0].viability));

const table = (title: string, pick: (use: UseSimulation) => number, show: (value: number) => string) => {
  console.log(`\n${title.padEnd(14)}      p10      p25      p50      p75      p90`);
  for (const use of USE_IDS) {
    const open = all.map((s) => s.uses.find((u) => u.use === use)!).filter((u) => u.viability !== "blocked");
    console.log(use.padEnd(14), spread(open.map(pick), show), ` n=${open.length}`);
  }
};
table("VISITS/DAY", (u) => u.footTraffic.total, format.integer);
table("REVENUE", (u) => u.revenue.base, format.money);
table("SALES PSF", (u) => u.revenue.base / u.leasedSqft, format.money);
table("RENT RATIO", (u) => u.rent.ratio, (v) => format.percent(v));
table("PAYBACK", (u) => u.economics.paybackMonths ?? Infinity, (v) => v.toFixed(0));
table("UNMET SPEND", (u) => u.catchment.unmetSpend, format.money);
table("RENT UPLIFT", (u) => u.uplift.rentUplift, (v) => format.percentChange(v));
table("VALUE UPLIFT", (u) => u.uplift.valueUplift, format.money);
table("FIT SCORE", (u) => u.fitScore, format.score);
console.log("\nViability by use");
for (const use of USE_IDS) console.log(use.padEnd(12), count(all, (s) => s.uses.find((u) => u.use === use)!.viability));

const rows = buildLeaderboard(model, simulations).filter((row) => row.isBestFit);
console.log("\nTOP STOREFRONTS");
for (const row of rows.slice(0, 14)) {
  console.log(
    format.score(row.opportunity).padStart(4), row.use.padEnd(11), `${row.address}, ${row.neighborhoodName}`.padEnd(52),
    format.sqft(row.sqft).padStart(13), format.money(row.revenueBase).padStart(8), format.payback(row.paybackMonths).padStart(12),
    format.percent(row.rentRatio, 1).padStart(7), format.percentChange(row.rentUplift).padStart(6), format.moneyChange(row.valueUplift).padStart(9),
  );
}
