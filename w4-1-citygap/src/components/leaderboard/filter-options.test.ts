import { beforeAll, describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { buildCityModel, buildLeaderboard, simulateAllNow, type CityModel } from "@/lib/engine";
import {
  activeFilters,
  filterRows,
  NO_FILTERS,
  rankRows,
  type RankedRow,
} from "@/lib/report/leaderboard-view";
import {
  chosenOption,
  optionsOf,
  selectFilters,
  usableFilters,
  type SelectFilter,
} from "./filter-options";

let model: CityModel;
let rows: RankedRow[];
let filters: SelectFilter[];

beforeAll(() => {
  const { dataset, geometry } = loadDemoFromDisk();
  model = buildCityModel(dataset, geometry);
  rows = rankRows(buildLeaderboard(model, simulateAllNow(model)), "best");
  filters = selectFilters(model);
});

const nothing = new Set<string>();

describe("selectFilters", () => {
  it("starts every list with the option that switches the filter off", () => {
    for (const filter of filters) {
      const [off] = optionsOf(filter);
      expect(activeFilters({ ...NO_FILTERS, ...off.set })).toEqual([]);
      expect(chosenOption(filter, NO_FILTERS)).toBe(off);
    }
  });

  it("offers nothing that is empty in the demo city", () => {
    for (const filter of filters) {
      for (const { label, set } of optionsOf(filter)) {
        const count = filterRows(rows, { ...NO_FILTERS, ...set }, nothing).length;
        expect(count, `${filter.label}: ${label}`).toBeGreaterThan(0);
      }
    }
  });

  it("switches on exactly the filter it belongs to, and finds the choice again", () => {
    for (const filter of filters) {
      optionsOf(filter).forEach((option, i) => {
        const chosen = { ...NO_FILTERS, ...option.set };
        expect(chosenOption(filter, chosen)).toBe(option);
        if (i > 0) expect(activeFilters(chosen)).toEqual([filter.id]);
      });
    }
  });

  it("covers every size without a gap", () => {
    const sizes = optionsOf(filters.find(({ id }) => id === "size")!).slice(1);
    for (const row of rows) {
      const bands = sizes.filter(
        ({ set }) => filterRows([row], { ...NO_FILTERS, ...set }, nothing).length === 1,
      );
      expect(bands.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("usableFilters", () => {
  it("keeps a neighborhood this dataset has and drops one it does not have", () => {
    const known = { ...NO_FILTERS, place: `area:${rows[0].neighborhoodId}`, use: "gym" as const };
    expect(usableFilters(known, filters)).toBe(known);
    expect(usableFilters({ ...known, place: "area:kensington-calgary" }, filters)).toEqual({
      ...known,
      place: "any",
    });
  });
});
