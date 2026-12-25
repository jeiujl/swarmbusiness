import * as format from "../format";
import { TABLE_IDS, type Dataset, type TableId } from "../types";
import { SCHEMAS } from "./schema";

/** "stores.csv", or "stores.csv and 2 more files" */
export function describeFiles(names: readonly string[]): string {
  const [first, ...more] = new Set(names);
  return more.length === 0 ? first : `${first} and ${format.plural(more.length, "more file")}`;
}

/** Where the rows of one table come from. */
export function originOf(table: TableId, { source, [table]: rows }: Dataset): string {
  if (source.kind === "demo" || !source.importedTables?.includes(table)) return "Modeled demo data";
  const files = source.tableFiles?.[table];
  if (files && files.length > 0) return describeFiles(files);
  return rows.length === 0 ? "Left empty by the import" : (source.filename ?? "Your file");
}

/** The whole dataset in a sentence or two: which city, from where, and what is still modeled. */
export function datasetInShort({ city, source }: Dataset): string {
  if (source.kind === "demo") {
    return `This is a modeled ${city}. The map is real, the people follow the scale of the 2021 neighborhood profiles, and the businesses, storefronts and rents are invented.`;
  }
  const date = source.importedAt ? `, imported on ${format.longDate(new Date(source.importedAt))}` : "";
  const modeled = TABLE_IDS.filter((table) => !source.importedTables?.includes(table));
  const rest =
    modeled.length > 0
      ? ` What is still modeled demo data: ${format.list(modeled.map((table) => SCHEMAS[table].label.toLowerCase()))}.`
      : "";
  return `This is ${city}, from ${source.filename ?? "your file"}${date}.${rest}`;
}

/*
 * What the demo is made of. The Data page and docs/DATA.md print these lists, so they say the same.
 */

export type OriginKind = "real" | "modeled" | "invented";

export const ORIGIN_KINDS: Record<OriginKind, { label: string; meaning: string }> = {
  real: { label: "Real", meaning: "Taken from public sources and simplified for drawing." },
  modeled: { label: "Modeled", meaning: "Set to the scale of real figures, by formula or by hand. None of it is an official statistic." },
  invented: { label: "Invented", meaning: "Written for this demo. Nothing here can be leased or visited." },
};

export const DEMO_ORIGINS: readonly { kind: OriginKind; part: string; origin: string }[] = [
  {
    kind: "real",
    part: "Neighborhood boundaries, streets, rivers, railways, transit lines and stations",
    origin: "City of Toronto open data.",
  },
  { kind: "real", part: "Shoreline and contour lines", origin: "Public elevation data." },
  {
    kind: "modeled",
    part: "People, households, income, ages and renters",
    origin: "The scale of the City’s 2021 neighborhood profiles, then rounded and adjusted.",
  },
  {
    kind: "modeled",
    part: "Household spending",
    origin: "Follows from household size, age, children and renting.",
  },
  {
    kind: "modeled",
    part: "Daytime workers, expected growth and rent levels",
    origin: "Set by hand for each neighborhood.",
  },
  {
    kind: "modeled",
    part: "Riders at a stop",
    origin: "The scale of published TTC figures for stations. Surface stops are modeled.",
  },
  {
    kind: "invented",
    part: "Businesses and their names",
    origin: "Any resemblance to a real business is a coincidence.",
  },
  {
    kind: "invented",
    part: "Vacant storefronts, rents, former uses and zoning notes",
    origin: "Zoning codes follow the format of the bylaw but describe no real lot.",
  },
  {
    kind: "invented",
    part: "Street numbers",
    origin: "Counted along real blocks. No particular building is meant.",
  },
];

export interface Credit {
  source: string;
  used: string;
  /** What has to be said wherever it is shown. */
  statement: string;
  link: { label: string; url: string };
}

export const CREDITS: readonly Credit[] = [
  {
    source: "City of Toronto Open Data",
    used: "Neighbourhoods, Toronto Centreline, Business Improvement Areas, TTC Routes and Schedules, TTC Subway Station Usage and the 2021 Neighbourhood Profiles.",
    statement: "Contains information licensed under the Open Government Licence – Toronto.",
    link: { label: "Open Government Licence – Toronto", url: "https://open.toronto.ca/open-data-license/" },
  },
  {
    source: "Terrain Tiles",
    used: "Contour lines and the shoreline.",
    statement:
      "Combines public elevation data, including data from Natural Resources Canada under the Open Government Licence – Canada and data courtesy of the U.S. Geological Survey.",
    link: { label: "Terrain Tiles", url: "https://registry.opendata.aws/terrain-tiles/" },
  },
];
