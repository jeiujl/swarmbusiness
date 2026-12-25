import { describe, expect, it } from "vitest";
import { buildCityModel } from "@/lib/engine";
import { CATEGORY_IDS } from "@/lib/types";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import {
  buildChoropleth,
  classRange,
  describeChoropleth,
  METRIC_IDS,
  pickBreaks,
} from "./choropleth";

const { dataset, geometry } = loadDemoFromDisk();
const model = buildCityModel(dataset, geometry);

const sizes = (values: number[], breaks: number[]) => {
  const edges = [-Infinity, ...breaks, Infinity];
  return edges.slice(1).map((end, i) => values.filter((v) => v >= edges[i] && v < end).length);
};

describe("pickBreaks", () => {
  it("prefers round numbers close to equal shares", () => {
    const values = Array.from({ length: 101 }, (_, i) => i);
    expect(pickBreaks(values)).toEqual([20, 40, 60, 80]);
  });

  it("gives each value its own class when there are few", () => {
    expect(pickBreaks([3, 3, 7, 7, 9])).toEqual([7, 9]);
    expect(pickBreaks([4, 4, 4])).toEqual([]);
    expect(pickBreaks([])).toEqual([]);
  });

  it("never leaves a class empty, even when many values are the same", () => {
    const values = [...Array(40).fill(12), 13, 14, 20, 31, 33, 36, 48, 60, 61, 75];
    const breaks = pickBreaks(values);
    expect(breaks).toHaveLength(4);
    expect(Math.min(...sizes(values, breaks))).toBeGreaterThan(0);
  });

  it("returns breaks in rising order", () => {
    const breaks = pickBreaks([1, 2, 3, 4, 5, 1000, 2000, 90_000]);
    expect(breaks).toEqual([...new Set(breaks)].sort((a, b) => a - b));
  });
});

describe("buildChoropleth", () => {
  it.each(METRIC_IDS)("spreads the city over five classes for %s", (metric) => {
    const { classes, full } = buildChoropleth(model, metric, "all");
    expect(classes).toHaveLength(5);
    expect(full).toEqual([]);
    const counts = classes.map((item) => item.areaIds.length);
    expect(counts.reduce((a, b) => a + b)).toBe(112);
    expect(Math.max(...counts)).toBeLessThan(45);
    expect(Math.min(...counts)).toBeGreaterThan(5);
  });

  it("prints ranges that touch but never overlap", () => {
    const { classes } = buildChoropleth(model, "opportunity", "all");
    for (const [i, item] of classes.slice(1).entries()) expect(item.from).toBe(classes[i].to + 1);
    expect(classRange("opportunity", classes[1])).toMatch(/^\d+ to \d+$/);
  });

  it.each(CATEGORY_IDS)("sets apart neighborhoods that are already full for %s", (category) => {
    const { classes, full, fill } = buildChoropleth(model, "leakage", category);
    const saturated = model.dataset.neighborhoods.filter(
      ({ id }) => model.neighborhoods[id].categories[category].status === "saturated",
    );
    expect(full).toHaveLength(saturated.length);
    expect(full.every((id) => fill[id] === "var(--sage)")).toBe(true);
    expect(classes.every((item) => item.areaIds.length > 0)).toBe(true);
    expect(Object.keys(fill)).toHaveLength(112);
  });

  it("says in words where the metric is highest and lowest", () => {
    const words = describeChoropleth(model, buildChoropleth(model, "opportunity", "all"));
    const [first, second, third] = model.ranking.map((id) => model.neighborhoodById.get(id)?.name);
    expect(words).toMatch(/^Opportunity score, by neighborhood\. Highest in .+, lowest in .+\.$/);
    for (const name of [first, second, third]) expect(words).toContain(name);
  });

  it("ignores the category for income and population", () => {
    expect(buildChoropleth(model, "income", "groceries").title).toBe("Median household income");
    expect(buildChoropleth(model, "leakage", "groceries").title).toBe("Leakage for groceries");
  });
});
