import { distanceMeters } from "../../src/lib/geo/projection";
import { datasetToJson, tableToCsv } from "../../src/lib/data/export";
import { TABLE_IDS, type Dataset } from "../../src/lib/types";
import { buildHamilton } from "./hamilton";

/** The Junction and the neighborhoods around it, so the storefront of the demo keeps its story. */
const CENTER = "the-junction";
const AREAS = 16;

export function westEnd(city: Dataset): Dataset {
  const center = city.neighborhoods.find(({ id }) => id === CENTER);
  if (!center) throw new Error(`${CENTER} is not in the dataset`);
  const distance = new Map(
    city.neighborhoods.map(({ id, centroid }) => [id, distanceMeters(centroid, center.centroid)]),
  );
  const near = [...distance].sort(([, a], [, b]) => a - b).slice(0, AREAS);
  const kept = new Set(near.map(([id]) => id));
  return {
    ...city,
    id: "west-end",
    neighborhoods: city.neighborhoods.filter(({ id }) => kept.has(id)),
    spending: city.spending.filter(({ neighborhoodId }) => kept.has(neighborhoodId)),
    businesses: city.businesses.filter(({ neighborhoodId }) => kept.has(neighborhoodId)),
    vacancies: city.vacancies.filter(({ neighborhoodId }) => kept.has(neighborhoodId)),
  };
}

/** Every sample file by name. The same files stand in samples/ and, for download, in public/samples/. */
export function buildSamples(toronto: Dataset): Map<string, string> {
  const part = westEnd(toronto);
  return new Map([
    ...TABLE_IDS.map((table): [string, string] => [`${table}.csv`, tableToCsv(table, part)]),
    ["citygap-hamilton.json", datasetToJson(buildHamilton())],
  ]);
}
