import { readFileSync } from "node:fs";
import { assembleDemoDataset, indexGeometry } from "../src/lib/data/builtin";
import type { Dataset, GeometryIndex } from "../src/lib/types";

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${path}`, import.meta.url), "utf8"));

/** Reads the seeded dataset from disk, for scripts and tests. */
export function loadDemoFromDisk(): { dataset: Dataset; geometry: GeometryIndex } {
  return {
    dataset: assembleDemoDataset({
      neighborhoods: read("demo/neighborhoods.json"),
      spending: read("demo/spending.json"),
      businesses: read("demo/businesses.json"),
      vacancies: read("demo/vacancies.json"),
    }),
    geometry: indexGeometry(read("geo/areas.json")),
  };
}
