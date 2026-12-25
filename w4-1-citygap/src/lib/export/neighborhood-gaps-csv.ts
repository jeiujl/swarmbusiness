import { CATEGORIES } from "../catalog";
import type { CityModel } from "../engine";
import {
  CATEGORY_IDS,
  type CategoryModel,
  type Neighborhood,
  type NeighborhoodModel,
  type SupplyStatus,
} from "../types";
import { decimals, percentPoints, toCsv, whole, type CsvColumn } from "./csv";

interface GapRow {
  area: Neighborhood;
  result: NeighborhoodModel;
  category: CategoryModel;
}

const STATUS: Record<SupplyStatus, string> = {
  underserved: "Underserved",
  balanced: "Balanced",
  saturated: "Enough shops",
};

const COLUMNS: CsvColumn<GapRow>[] = [
  { header: "Neighborhood", value: ({ area }) => area.name },
  { header: "District", value: ({ area }) => area.district },
  { header: "Category", value: ({ category }) => CATEGORIES[category.category].label },
  { header: "Demand (CAD per year)", value: ({ category }) => whole(category.demand) },
  {
    header: "Captured by local shops (CAD per year)",
    value: ({ category }) => whole(category.captured),
  },
  { header: "Gap (CAD per year)", value: ({ category }) => whole(category.gap) },
  { header: "Leakage (%)", value: ({ category }) => percentPoints(category.leakage) },
  {
    header: "Winnable by new shops (CAD per year)",
    value: ({ category }) => whole(category.recoverable),
  },
  { header: "Local businesses", value: ({ category }) => category.businessCount },
  {
    header: "Sales they can handle (CAD per year)",
    value: ({ category }) => whole(category.capacity),
  },
  {
    header: "Supply (% of local demand)",
    value: ({ category }) => percentPoints(category.saturation),
  },
  { header: "Supply status", value: ({ category }) => STATUS[category.status] },
  {
    header: "Category opportunity score (0 to 100)",
    value: ({ category }) => decimals(category.score.total, 1),
  },
  {
    header: "Neighborhood opportunity score (0 to 100)",
    value: ({ result }) => decimals(result.score.total, 1),
  },
  { header: "Neighborhood rank", value: ({ result }) => result.rank },
  { header: "Vacant storefronts", value: ({ result }) => result.vacancyCount },
  { header: "Neighborhood id", value: ({ area }) => area.id },
];

/** One record per neighborhood and category, best neighborhood first. */
export function neighborhoodGapsCsv(model: CityModel, source: string): string {
  const rows = model.ranking.flatMap((id): GapRow[] => {
    const area = model.neighborhoodById.get(id);
    const result = model.neighborhoods[id];
    return area && result
      ? CATEGORY_IDS.map((category) => ({ area, result, category: result.categories[category] }))
      : [];
  });
  return toCsv([...COLUMNS, { header: "Data source", value: () => source }], rows);
}
