import * as format from "../../format";
import { isOnTorontoSheet } from "../../geo/projection";
import { TABLE_IDS, type Dataset, type DatasetSource, type TableId } from "../../types";
import { describeFiles } from "../provenance";
import { SCHEMAS } from "../schema";
import { cleanText, slug } from "../text";
import { combine, type ImportContext, type TableChange, type Tables } from "./combine";
import { decodeFile, MAX_FILES, type Refusal } from "./decode";
import { parseText, type RawTable } from "./parse";
import { ProblemLog, type Problem } from "./problems";
import { recognizeColumns, recognizeTable, type Recognition } from "./recognize";
import { DefaultLog, readRows, shown, type TableInProgress, type UsedDefault } from "./rows";

/** A chosen file, or text that was pasted. The bytes are null when the file could not be opened. */
export type ImportSource = { name: string } & ({ bytes: Uint8Array | null } | { text: string });

export interface ReviewedFile {
  name: string;
  /** The tables in it that can be used, with their number of rows. */
  tables: { table: TableId; rows: number }[];
  /** Why the file, or one of its tables, cannot be used. */
  refused?: Refusal;
  /** What the file says about itself. */
  notice?: string;
}

export interface ReviewedTable {
  table: TableId;
  /** Rows in the files, and how many of them can be used. */
  found: number;
  usable: number;
  /** Columns that were recognized, with the header as it is written in the file. */
  columns: { key: string; header: string }[];
  ignored: string[];
  /** The first rows as they stand in the file, in the order of `columns`. */
  preview: { row: number; values: string[] }[];
  problems: Problem[];
  defaults: UsedDefault[];
}

export interface ImportReview {
  files: ReviewedFile[];
  tables: ReviewedTable[];
  changes: TableChange[];
  /** The city as the files name it or as the positions show it. Null when a person has to say. */
  city: string | null;
  /** The data as it would be. Null when there is nothing to import. */
  result: Tables | null;
}

interface TableUnderReview extends TableInProgress {
  columns: ReviewedTable["columns"];
  ignored: Set<string>;
  preview: ReviewedTable["preview"];
}

type Found = Map<TableId, TableUnderReview>;

const PREVIEW_ROWS = 5;

/** Reads files without changing anything: what was recognized, what is wrong, what would change. */
export function reviewImport(sources: readonly ImportSource[], context: ImportContext): ImportReview {
  const found: Found = new Map();
  let named: string | undefined;
  const files = sources.map((source, i): ReviewedFile => {
    if (i >= MAX_FILES) {
      return {
        name: source.name,
        tables: [],
        refused: {
          message: `CityGap reads ${MAX_FILES} files at a time.`,
          fix: "Import the rest afterwards, or join files of the same kind.",
        },
      };
    }
    const { file, city } = readSource(source, found);
    named ??= city;
    return file;
  });
  const combined = combine(found, context);
  const result = combined?.tables ?? null;
  return {
    files,
    tables: TABLE_IDS.flatMap((table) => {
      const progress = found.get(table);
      if (!progress) return [];
      const { found: rows, columns, ignored, preview, problems, defaults } = progress;
      return [
        {
          table,
          found: rows,
          usable: result?.[table].length ?? 0,
          columns,
          ignored: [...ignored],
          preview,
          problems: problems.list(),
          defaults: defaults.list(table),
        },
      ];
    }),
    changes: combined?.changes ?? [],
    city: named ?? (result ? cityOf(result, found, context.current) : null),
    result,
  };
}

function cityOf({ neighborhoods }: Tables, found: Found, current: Dataset): string | null {
  if (!found.has("neighborhoods")) return current.city;
  return isOnTorontoSheet(neighborhoods.map(({ centroid }) => centroid)) ? "Toronto" : null;
}

function readSource(source: ImportSource, found: Found): { file: ReviewedFile; city?: string } {
  const name = cleanText(source.name, 80).text || "Unnamed file";
  const bytes = "text" in source ? new TextEncoder().encode(source.text) : source.bytes;
  const decoded = decodeFile(bytes);
  if ("refused" in decoded) return { file: { name, tables: [], refused: decoded.refused } };
  const parsed = parseText(decoded.text);
  if ("refused" in parsed) return { file: { name, tables: [], refused: parsed.refused } };

  const file: ReviewedFile = { name, tables: [] };
  if (parsed.notice) file.notice = cleanText(parsed.notice, 160).text;
  for (const raw of parsed.tables) {
    const recognized = raw.table
      ? recognizeColumns(raw.table, raw.headers)
      : recognizeTable(raw.headers, name);
    const reason = whyNot(raw, recognized, found);
    if (reason || !recognized) {
      file.refused ??= reason ?? undefined;
      continue;
    }
    file.tables.push({ table: recognized.table, rows: raw.rows.length });
    addTable(name, raw, recognized, found);
  }
  return { file, city: parsed.city && cleanText(parsed.city, 40).text };
}

/** Why a table cannot be used at all, or null when it can. */
function whyNot({ rows, headers }: RawTable, recognized: Recognition | null, found: Found): Refusal | null {
  if (!recognized) {
    const names = headers.filter(Boolean).slice(0, 4).map((header) => `“${shown(header)}”`);
    return {
      message:
        names.length > 0
          ? `CityGap has no table with columns such as ${format.list(names)}.`
          : "The first row holds no column names.",
      fix: "Compare the first row with one of the templates. It has to hold the column names.",
    };
  }
  const { table, missing, positions } = recognized;
  const { plural, maxRows } = SCHEMAS[table];
  if (missing.length > 0) {
    const names = format.list(missing.map(({ key }) => key));
    return {
      message: `This looks like a table of ${plural}, but no column is called ${names}.`,
      fix: "Add what is missing, or rename the column that holds it.",
    };
  }
  if (table === "spending" && positions.size < 2) {
    return {
      message: "This looks like a table of spending profiles, but it has no spending category.",
      fix: "Add a column for at least one category, such as groceries.",
    };
  }
  if (rows.length === 0) {
    return { message: "There are column names, but no rows below them.", fix: "Add at least one row." };
  }
  const total = rows.length + (found.get(table)?.found ?? 0);
  if (total > maxRows) {
    return {
      message: `${format.integer(total)} rows are more than CityGap can model at once. The limit for ${plural} is ${format.integer(maxRows)}.`,
      fix: "Keep the part of the city you work in, and leave out the rest.",
    };
  }
  return null;
}

function addTable(file: string, raw: RawTable, recognized: Recognition, found: Found): void {
  const { table, positions, ignored } = recognized;
  let progress = found.get(table);
  if (!progress) {
    const columns = [...positions].sort(([, a], [, b]) => a - b);
    progress = {
      rows: [],
      found: 0,
      problems: new ProblemLog(),
      defaults: new DefaultLog(),
      columns: columns.map(([key, position]) => ({ key, header: raw.headers[position] })),
      ignored: new Set(),
      preview: raw.rows.slice(0, PREVIEW_ROWS).map(({ row, values }) => ({
        row,
        values: columns.map(([, position]) => shown(values[position]) ?? ""),
      })),
    };
    found.set(table, progress);
  }
  for (const header of ignored) progress.ignored.add(header);
  progress.found += raw.rows.length;
  progress.rows.push(...readRows(file, raw, recognized, progress.problems));
}

/**
 * The dataset an accepted review leads to. An import on top of an earlier one keeps the tables it
 * does not replace, and the source remembers which file each table came from.
 */
export function applyImport(
  review: ImportReview,
  current: Dataset,
  { city, importedAt }: { city: string; importedAt: string },
): Dataset {
  if (!review.result) throw new Error("There is nothing to import.");
  const tableFiles: DatasetSource["tableFiles"] = { ...current.source.tableFiles };
  for (const { table, kind, after } of review.changes) {
    if (kind === "new") {
      tableFiles[table] = review.files
        .filter(({ tables }) => tables.some((entry) => entry.table === table))
        .map(({ name }) => name);
    } else if (after === 0) {
      delete tableFiles[table];
    }
  }
  const { result } = review;
  /* A table that lost all its rows holds nothing modeled any more. */
  const importedTables = TABLE_IDS.filter((table) => tableFiles[table] || result[table].length === 0);
  const { neighborhoods, ...others } = result;
  return {
    id: `import-${slug(city) || "city"}`,
    city,
    source: {
      kind: "import",
      filename: describeFiles(importedTables.flatMap((table) => tableFiles[table] ?? [])),
      importedTables,
      tableFiles,
      importedAt,
    },
    neighborhoods: neighborhoods.map((area) => (area.district === "" ? { ...area, district: city } : area)),
    ...others,
  };
}
