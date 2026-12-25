import type { Station } from "../../geo/basemap";
import { distanceMeters } from "../../geo/projection";
import * as format from "../../format";
import {
  TABLE_IDS,
  type Dataset,
  type GeometryIndex,
  type LngLat,
  type Neighborhood,
  type SpendingProfile,
  type TableId,
} from "../../types";
import { SCHEMAS, type Cells, type ColumnDef, type TableRecords } from "../schema";
import { plainKey } from "../text";
import { IdRegister } from "./ids";
import { Gazetteer, isSamePlace } from "./places";
import type { ProblemPlace } from "./problems";
import { fillGaps, type ReadRow, type TableInProgress } from "./rows";

export type Tables = Pick<Dataset, TableId>;

export interface TableChange {
  table: TableId;
  before: number;
  after: number;
  /** "new" came from the files, "kept" is untouched, "refitted" was matched to new neighborhoods. */
  kind: "new" | "kept" | "refitted";
  /** What the counts do not say. */
  notes: string[];
}

export interface ImportContext {
  current: Dataset;
  builtIn: GeometryIndex;
  /** Rail stations, for storefronts that come without transit. */
  stations: readonly Station[];
}

/** One city at a time. A row this far from the rest is a typing mistake or another city. */
const MAX_CITY_RADIUS_M = 120_000;
/** A ten-minute walk. */
const STATION_REACH_M = 800;

/** Fits imported tables to each other and to the ones that stay. Null when no row can be used. */
export function combine(
  found: ReadonlyMap<TableId, TableInProgress>,
  { current, builtIn, stations }: ImportContext,
): { tables: Tables; changes: TableChange[] } | null {
  const table = (id: TableId) => found.get(id);
  const progress = table("neighborhoods");
  const neighborhoods = progress ? buildNeighborhoods(progress, current) : current.neighborhoods;
  if (found.size === 0 || neighborhoods.length === 0) return null;

  const gazetteer = new Gazetteer(neighborhoods, builtIn);
  const kept = progress ? refit(current, neighborhoods, gazetteer) : current;
  const spending = table("spending");
  const businesses = table("businesses");
  const vacancies = table("vacancies");
  const tables: Tables = {
    neighborhoods,
    spending: spending ? buildSpending(spending, gazetteer) : kept.spending,
    businesses: businesses ? buildPlaced("businesses", businesses, gazetteer) : kept.businesses,
    vacancies: vacancies
      ? buildPlaced("vacancies", vacancies, gazetteer, (cells) => findStation(cells, stations))
      : kept.vacancies,
  };
  if (![...found.keys()].some((id) => tables[id].length > 0)) return null;

  return {
    tables,
    changes: TABLE_IDS.map((id) => {
      const kind = found.has(id) ? "new" : progress ? "refitted" : "kept";
      return {
        table: id,
        kind,
        before: current[id].length,
        after: tables[id].length,
        notes: kind === "kept" ? [] : notesOn(id, tables, gazetteer, kind === "refitted" ? current[id].length : 0),
      };
    }),
  };
}

const pointOf = ({ lng, lat }: Cells): LngLat => [Number(lng), Number(lat)];
const placeOf = ({ file, row }: ReadRow, value: string): ProblemPlace => ({ file, row, value });

function buildNeighborhoods(
  { rows, problems, defaults }: TableInProgress,
  current: Dataset,
): Neighborhood[] {
  const middle = middleOf(rows.map(({ cells }) => pointOf(cells)));
  const ids = new IdRegister("neighborhoods", problems);
  const rowByName = new Map<string, number>();
  const nameByPosition = new Map<string, string>();
  const known = new Map(current.neighborhoods.map((area) => [plainKey(area.name), area]));
  const neighborhoods: Neighborhood[] = [];
  for (const line of rows) {
    const { cells, row } = line;
    const point = pointOf(cells);
    if (distanceMeters(point, middle) > MAX_CITY_RADIUS_M) {
      problems.add(
        {
          severity: "error",
          message: "This is too far from the other neighborhoods.",
          fix: "Check the position, and import one city at a time.",
        },
        placeOf(line, `${cells.lat}, ${cells.lng}`),
        "lat",
      );
      continue;
    }
    const name = String(cells.name);
    const nameKey = plainKey(name) || name;
    const earlier = rowByName.get(nameKey);
    if (earlier !== undefined) {
      problems.add(
        {
          severity: "error",
          message: "This name occurs twice.",
          fix: "Keep one row for each neighborhood, or give them different names.",
        },
        placeOf(line, `${name}, also in row ${earlier}`),
        "name",
      );
      continue;
    }
    /* Without an id, a neighborhood the app knows gets the one its boundary is drawn under. */
    const twin = known.get(nameKey);
    if (cells.id === undefined && twin && distanceMeters(twin.centroid, point) < 2_500) cells.id = twin.id;
    const filled = fillGaps("neighborhoods", cells);
    /* The name of the city, which may not be known yet. `applyImport` fills it in. */
    cells.district ??= "";
    if (!ids.claim(line)) continue;
    defaults.add(filled);
    const beneath = nameByPosition.get(point.join());
    if (beneath !== undefined) {
      problems.add(
        {
          severity: "warning",
          message: "Another neighborhood has the same position, so one hides the other on the map.",
          fix: "Check the latitude and longitude of both.",
        },
        placeOf(line, `${name} and ${beneath}`),
        "lat",
      );
    }
    nameByPosition.set(point.join(), name);
    rowByName.set(nameKey, row);
    neighborhoods.push(SCHEMAS.neighborhoods.toRecord(cells));
  }
  return neighborhoods;
}

/** The median in each direction, which one stray row cannot pull away. */
function middleOf(points: LngLat[]): LngLat {
  const median = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
  return [median(points.map(([lng]) => lng)), median(points.map(([, lat]) => lat))];
}

function buildSpending({ rows, problems, defaults }: TableInProgress, gazetteer: Gazetteer): SpendingProfile[] {
  const seen = new Set<string>();
  const profiles: SpendingProfile[] = [];
  for (const line of rows) {
    const { cells } = line;
    const reference = String(cells.neighborhood);
    const area = gazetteer.named(reference);
    if (!area || seen.has(area.id)) {
      problems.add(
        area
          ? {
              severity: "error",
              message: "This neighborhood already has a spending row.",
              fix: "Keep one row for each neighborhood.",
            }
          : {
              severity: "error",
              message: "No neighborhood has this name or id.",
              fix: "Use one from the neighborhoods table, or import that table too.",
            },
        placeOf(line, reference),
        "neighborhood",
      );
      continue;
    }
    seen.add(area.id);
    cells.neighborhood = area.id;
    defaults.add(fillGaps("spending", cells));
    profiles.push(SCHEMAS.spending.toRecord(cells));
  }
  return profiles;
}

function buildPlaced<T extends "businesses" | "vacancies">(
  table: T,
  { rows, problems, defaults }: TableInProgress,
  gazetteer: Gazetteer,
  prepare: (cells: Cells) => ColumnDef[] = () => [],
): TableRecords[T][] {
  const ids = new IdRegister(table, problems);
  const records: TableRecords[T][] = [];
  for (const line of rows) {
    const { cells } = line;
    const { neighborhood: reference } = cells;
    const named = typeof reference === "string" ? gazetteer.named(reference) : undefined;
    const area = named ?? gazetteer.at(pointOf(cells));
    if (!area) {
      problems.add(
        {
          severity: "error",
          message: "This position is outside every neighborhood.",
          fix: "Check the latitude and longitude, or import the neighborhood it belongs to.",
        },
        placeOf(line, `${cells.lat}, ${cells.lng}`),
        "lat",
      );
      continue;
    }
    if (!named && reference !== undefined) {
      problems.add(
        {
          severity: "warning",
          message: "No neighborhood has this name, so the position decided.",
          fix: "Use a name or id from the neighborhoods table.",
        },
        placeOf(line, `${String(reference)}, now in ${area.name}`),
        "neighborhood",
      );
    }
    const filled = [...prepare(cells), ...fillGaps(table, cells)];
    cells.neighborhood = area.id;
    if (!ids.claim(line)) continue;
    defaults.add(filled);
    records.push(SCHEMAS[table].toRecord(cells));
  }
  return records;
}

const transitMode = SCHEMAS.vacancies.columns.find(({ key }) => key === "transit_mode") as ColumnDef;

/** Gives a storefront without transit the nearest rail station. Returns the column that stands for it. */
function findStation(cells: Cells, stations: readonly Station[]): ColumnDef[] {
  if (cells.transit_mode !== undefined || cells.transit_name !== undefined) return [];
  const point = pointOf(cells);
  let nearest: Station | undefined;
  let least = STATION_REACH_M;
  for (const station of stations) {
    const distance = distanceMeters(point, [station.lng, station.lat]);
    if (distance < least) [nearest, least] = [station, distance];
  }
  if (!nearest) return [];
  cells.transit_mode = "rail";
  cells.transit_name = `${nearest.name} station`;
  cells.transit_lines = nearest.lines;
  cells.transit_distance_m = Math.round(least / 10) * 10;
  cells.transit_daily_riders = nearest.riders;
  return [transitMode];
}

/** The rows an import does not replace, matched to neighborhoods that are not the ones they had. */
function refit(
  current: Dataset,
  neighborhoods: Neighborhood[],
  gazetteer: Gazetteer,
): Pick<Dataset, "spending" | "businesses" | "vacancies"> {
  const before = new Map(current.neighborhoods.map((area) => [area.id, area]));
  const staying = new Set(
    neighborhoods.filter((area) => {
      const old = before.get(area.id);
      return old && isSamePlace(old, area);
    }).map(({ id }) => id),
  );
  function place<Row extends { neighborhoodId: string; lat: number; lng: number }>(rows: Row[]): Row[] {
    return rows.flatMap((row) => {
      if (staying.has(row.neighborhoodId)) return [row];
      const area = gazetteer.at([row.lng, row.lat]);
      return area ? [{ ...row, neighborhoodId: area.id }] : [];
    });
  }
  return {
    spending: current.spending.filter(({ neighborhoodId }) => staying.has(neighborhoodId)),
    businesses: place(current.businesses),
    vacancies: place(current.vacancies),
  };
}

function notesOn(table: TableId, tables: Tables, gazetteer: Gazetteer, before: number): string[] {
  const { neighborhoods } = tables;
  const rows = tables[table];
  const { singular, plural } = SCHEMAS[table];
  const notes: string[] = [];
  const without = (ids: Iterable<string>) => {
    const having = new Set(ids);
    return neighborhoods.filter(({ id }) => !having.has(id)).length;
  };
  const these = (count: number) =>
    count === neighborhoods.length ? "No neighborhood has" : `${format.plural(count, "neighborhood")} ${count === 1 ? "has" : "have"}`;

  const outside = before - rows.length;
  if (outside > 0 && table !== "spending") {
    notes.push(
      `${format.plural(outside, singular, plural)} of the current data ${outside === 1 ? "is" : "are"} outside the new neighborhoods and will be left out.`,
    );
  }
  if (table === "neighborhoods" && gazetteer.undrawn > 0) {
    const some = gazetteer.undrawn < neighborhoods.length;
    notes.push(
      `${some ? format.plural(gazetteer.undrawn, "neighborhood") : "The neighborhoods"} will be drawn as circles of the right size, because CityGap has no boundary for ${some ? "some of them" : "them"}.`,
    );
  }
  if (table === "spending") {
    const count = without(tables.spending.map(({ neighborhoodId }) => neighborhoodId));
    if (count > 0) {
      const none = count === neighborhoods.length;
      notes.push(`${these(count)} ${none ? "a" : "no"} spending row, so a typical household budget is used there.`);
    }
  }
  if (table === "businesses") {
    const count = without(tables.businesses.map(({ neighborhoodId }) => neighborhoodId));
    if (count > 0) {
      const none = count === neighborhoods.length;
      notes.push(
        `${these(count)} ${none ? "a" : "no"} business, so all spending there counts as leaving. Import businesses to see what is really missing.`,
      );
    }
  }
  if (table === "vacancies" && rows.length === 0) {
    notes.push("No vacant storefront is left to simulate. Import some for this city.");
  }
  return notes;
}
