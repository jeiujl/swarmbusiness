import { TABLE_IDS, type TableId } from "../../types";
import { SCHEMAS, type ColumnDef } from "../schema";
import { plainKey } from "../text";

export interface Recognition {
  table: TableId;
  /** Where each schema column stands in the file. */
  positions: ReadonlyMap<string, number>;
  /** Headers of the file that no column uses. */
  ignored: string[];
  /** Required columns the file does not have. */
  missing: ColumnDef[];
}

const columnByHeader = Object.fromEntries(
  TABLE_IDS.map((table) => [
    table,
    new Map(
      SCHEMAS[table].columns
        .flatMap(({ key, aliases }) => [key, ...aliases].map((name): [string, string] => [plainKey(name), key]))
        .reverse(),
    ),
  ]),
) as Record<TableId, Map<string, string>>;

/** "Asking rent ($/sq ft)" is looked up as written, then without the unit in parentheses. */
function readHeader(table: TableId, header: string): string | undefined {
  /* A monthly rent would be read as a yearly one, so such a column is not taken at all. */
  if (/\bmonth/i.test(header)) return undefined;
  const known = columnByHeader[table];
  return known.get(plainKey(header)) ?? known.get(plainKey(header.replace(/\(.*\)|\[.*\]/g, "")));
}

function match(table: TableId, headers: readonly string[]): Recognition {
  const positions = new Map<string, number>();
  const ignored: string[] = [];
  /* The exact name wins over another word for the same column, wherever it stands. */
  const exact = new Map(SCHEMAS[table].columns.map(({ key }) => [plainKey(key), key]));
  headers.forEach((header, i) => {
    const key = exact.get(plainKey(header));
    if (key && !positions.has(key)) positions.set(key, i);
  });
  headers.forEach((header, i) => {
    if ([...positions.values()].includes(i) || header === "") return;
    const key = readHeader(table, header);
    if (key && !positions.has(key)) positions.set(key, i);
    else ignored.push(header);
  });
  const missing = SCHEMAS[table].columns.filter(
    ({ key, required }) =>
      required && !positions.has(key) && !(key === "category" && positions.has("segment")),
  );
  return { table, positions, ignored, missing };
}

/** A spending file is only one when it names a category, not just a neighborhood. */
function isComplete({ table, positions, missing }: Recognition): boolean {
  return missing.length === 0 && (table !== "spending" || positions.size > 1);
}

/** What people call such a file. Only decides between tables that fit equally well. */
const FILE_WORDS: Record<TableId, RegExp> = {
  neighborhoods: /neighbou?r|demograph|census|population/i,
  spending: /spend|expenditure|budget/i,
  businesses: /business|shops|stores|licen[cs]e|poi/i,
  vacancies: /vacan|listing|storefront|availab/i,
};

const required = (table: TableId) => SCHEMAS[table].columns.filter((column) => column.required).length;

/**
 * Which table a set of headers belongs to. When a required column is missing, the closest table is
 * returned with what it lacks. Null when nothing fits.
 */
export function recognizeTable(headers: readonly string[], fileName = ""): Recognition | null {
  const named = TABLE_IDS.find((table) => FILE_WORDS[table].test(fileName));
  const candidates = TABLE_IDS.map((table) => match(table, headers));
  const score = (candidate: Recognition) =>
    candidate.positions.size + (candidate.table === named ? 0.5 : 0);
  const complete = candidates.filter(isComplete).sort((a, b) => score(b) - score(a));
  if (complete[0]) return complete[0];

  const share = (candidate: Recognition) =>
    1 - candidate.missing.length / required(candidate.table) + (candidate.table === named ? 0.5 : 0);
  const closest = candidates
    .filter(({ positions, table }) => positions.size >= 2 || (table === named && positions.size > 0))
    .sort((a, b) => share(b) - share(a) || b.positions.size - a.positions.size);
  return closest[0] ?? null;
}

/** The columns of a table that the file names itself, as a JSON bundle does. */
export function recognizeColumns(table: TableId, headers: readonly string[]): Recognition {
  return match(table, headers);
}

/** How many of these cells are column names of one and the same table. */
export function knownHeaders(cells: readonly string[]): number {
  return Math.max(...TABLE_IDS.map((table) => match(table, cells).positions.size));
}
