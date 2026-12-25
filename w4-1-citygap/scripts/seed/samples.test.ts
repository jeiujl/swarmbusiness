import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyImport, reviewImport, type ImportSource } from "../../src/lib/data/import";
import { buildCityModel, simulateAllNow } from "../../src/lib/engine";
import type { Station } from "../../src/lib/geo/basemap";
import { resolveGeometry } from "../../src/lib/geo/geometry";
import { projectionFor } from "../../src/lib/geo/projection";
import { TABLE_IDS } from "../../src/lib/types";
import { loadDemoFromDisk } from "../load-demo";
import { fillDataDoc } from "./data-doc";
import { buildSamples } from "./samples";

const root = new URL("../../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const { dataset: toronto, geometry: builtIn } = loadDemoFromDisk();
const stations = JSON.parse(read("src/data/geo/stations.json")) as Station[];
const samples = buildSamples(toronto);
const HAMILTON = "citygap-hamilton.json";
const WEST_END = TABLE_IDS.map((table) => `${table}.csv`);

const importFiles = (...names: string[]) =>
  reviewImport(
    names.map((name): ImportSource => ({ name, text: read(`samples/${name}`) })),
    { current: toronto, builtIn, stations },
  );

/** Imports files and runs every storefront, as the app would. */
function simulate(...names: string[]) {
  const review = importFiles(...names);
  const dataset = applyImport(review, toronto, {
    city: review.city ?? "Unknown",
    importedAt: "2026-05-04T12:00:00.000Z",
  });
  const projection = projectionFor(dataset.neighborhoods.map(({ centroid }) => centroid));
  const model = buildCityModel(dataset, resolveGeometry(dataset.neighborhoods, builtIn, projection));
  const simulations = simulateAllNow(model);
  const winners = Object.values(simulations).map(({ winner }) => winner);
  return { dataset, model, simulations, winners };
}

describe("the sample files", () => {
  it.each(["samples/", "public/samples/"])("in %s are what the generator writes, and nothing else", (folder) => {
    expect(readdirSync(new URL(folder, root)).sort()).toEqual([...samples.keys()].sort());
    for (const [name, content] of samples) {
      expect(read(folder + name) === content, `${folder}${name} is out of date, run "npm run seed"`).toBe(true);
    }
  });

  it.each([...samples.keys()])("%s works on its own", (name) => {
    const { files, tables, result } = importFiles(name);
    expect(files[0].refused).toBeUndefined();
    expect(tables.map(({ table, problems, defaults }) => ({ table, problems, defaults }))).toEqual(
      tables.map(({ table }) => ({ table, problems: [], defaults: [] })),
    );
    expect(tables.every(({ found, usable }) => usable === found)).toBe(true);
    expect(result?.vacancies.length).toBeGreaterThan(0);
    const { winners } = simulate(name);
    expect(winners.filter(Boolean).length / winners.length).toBeGreaterThan(0.5);
  });

  it("of the west end work together, and 2950 Dundas St W keeps its story", () => {
    const { dataset, simulations } = simulate(...WEST_END);
    expect(dataset.city).toBe("Toronto");
    expect(dataset.source.importedTables).toEqual(TABLE_IDS);
    expect(dataset.neighborhoods).toHaveLength(16);

    const { winner, uses } = simulations["2950-dundas-st-w"];
    const score = Object.fromEntries(uses.map(({ use, fitScore }) => [use, fitScore]));
    expect(winner).toBe("grocery");
    expect(score.grocery).toBeGreaterThan(score.gym);
    expect(score.gym).toBeGreaterThan(score.coffee + 20);
  });

  it("show a second city that needs no boundary file", () => {
    const { dataset, model, winners } = simulate(HAMILTON);
    expect(dataset.city).toBe("Hamilton");
    expect(dataset.neighborhoods).toHaveLength(12);
    expect(dataset.businesses.length).toBeGreaterThanOrEqual(150);
    expect(dataset.vacancies).toHaveLength(20);
    expect(Object.values(model.geometry).every(({ origin }) => origin === "derived")).toBe(true);
    /* A city worth looking at has more than one answer, and some storefronts without any. */
    expect(new Set(winners).size).toBeGreaterThanOrEqual(5);
    expect(winners).toContain(null);
  });

  it("carry the notice that the figures are modeled", () => {
    expect(importFiles(HAMILTON).files[0].notice).toMatch(/^Modeled demo data/);
  });
});

describe("docs/DATA.md", () => {
  it("holds the columns, storefronts and feeds as the code has them", () => {
    const doc = read("docs/DATA.md");
    expect(fillDataDoc(doc) === doc, 'docs/DATA.md is out of date, run "npm run seed"').toBe(true);
  });
});
