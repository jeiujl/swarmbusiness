import type { Basemap, Station } from "../geo/basemap";
import type { Business, Dataset, GeometryIndex, Neighborhood, SpendingProfile, Vacancy } from "../types";
import { assembleDemoDataset, indexGeometry, type BuiltInArea } from "./builtin";

/*
 * Loaded on demand so no page pays for data it does not show. JSON imports lose literal types,
 * so each table is cast once here. `demo.test.ts` checks that the files really match.
 */

export async function loadDemoDataset(): Promise<Dataset> {
  const [neighborhoods, spending, businesses, vacancies] = await Promise.all([
    import("../../data/demo/neighborhoods.json"),
    import("../../data/demo/spending.json"),
    import("../../data/demo/businesses.json"),
    import("../../data/demo/vacancies.json"),
  ]);
  return assembleDemoDataset({
    neighborhoods: neighborhoods.default as unknown as Neighborhood[],
    spending: spending.default as unknown as SpendingProfile[],
    businesses: businesses.default as unknown as Business[],
    vacancies: vacancies.default as unknown as Vacancy[],
  });
}

/** Neighborhood shapes from Toronto open data, keyed by id. */
export async function loadBuiltInGeometry(): Promise<GeometryIndex> {
  const areas = await import("../../data/geo/areas.json");
  return indexGeometry(areas.default as unknown as BuiltInArea[]);
}

/** Subway, light rail and GO stations of Toronto. */
export async function loadStations(): Promise<Station[]> {
  const stations = await import("../../data/geo/stations.json");
  return stations.default as unknown as Station[];
}

/** Drawn layers under the neighborhoods: lake, rivers, roads, rail, transit and contours. */
export async function loadBasemap(): Promise<{ basemap: Basemap; stations: Station[] }> {
  const [basemap, stations] = await Promise.all([
    import("../../data/geo/basemap.json"),
    loadStations(),
  ]);
  return { basemap: basemap.default as unknown as Basemap, stations };
}
