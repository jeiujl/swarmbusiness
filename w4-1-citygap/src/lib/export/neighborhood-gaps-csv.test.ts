import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { CATEGORIES } from "../catalog";
import { buildCityModel } from "../engine";
import { MODELED_DATA_NOTICE } from "../report/notice";
import { CATEGORY_IDS } from "../types";
import { BYTE_ORDER_MARK } from "./csv";
import { neighborhoodGapsCsv } from "./neighborhood-gaps-csv";

const { dataset, geometry } = loadDemoFromDisk();
const model = buildCityModel(dataset, geometry);
const text = neighborhoodGapsCsv(model, MODELED_DATA_NOTICE).slice(BYTE_ORDER_MARK.length);
const { data: records, errors } = Papa.parse<Record<string, string>>(text, {
  header: true,
  skipEmptyLines: true,
});

describe("neighborhoodGapsCsv", () => {
  it("has a record for every neighborhood and category, best neighborhood first", () => {
    expect(errors).toEqual([]);
    expect(records.map((record) => [record["Neighborhood id"], record.Category])).toEqual(
      model.ranking.flatMap((id) =>
        CATEGORY_IDS.map((category) => [id, CATEGORIES[category].label]),
      ),
    );
    expect(records.every((record) => record["Data source"] === MODELED_DATA_NOTICE)).toBe(true);
  });

  it("adds up: demand is what local shops capture plus the gap", () => {
    for (const record of records) {
      const demand = Number(record["Demand (CAD per year)"]);
      const captured = Number(record["Captured by local shops (CAD per year)"]);
      const gap = Number(record["Gap (CAD per year)"]);
      expect(Math.abs(demand - captured - gap)).toBeLessThanOrEqual(1);
      expect(Number(record["Leakage (%)"])).toBeCloseTo((gap / demand) * 100, 0);
      expect(Number(record["Winnable by new shops (CAD per year)"])).toBeLessThanOrEqual(gap + 1);
    }
  });

  it("carries the same totals as the neighborhood on screen", () => {
    const [best] = model.ranking;
    const demand = records
      .filter((record) => record["Neighborhood id"] === best)
      .reduce((total, record) => total + Number(record["Demand (CAD per year)"]), 0);
    expect(Math.abs(demand - model.neighborhoods[best].totals.demand)).toBeLessThan(5);
  });
});
