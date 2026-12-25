import type { TableId } from "../../types";
import { AGE_KEYS, SCHEMAS, type Cells, type ColumnDef } from "../schema";
import { toId } from "../text";
import { holdsPercentPoints, readCell, type ColumnContext } from "./cells";
import type { RawTable } from "./parse";
import { readPosition } from "./places";
import type { Issue, ProblemLog, ProblemPlace } from "./problems";
import type { Recognition } from "./recognize";

/** One usable row, with nothing filled in yet. */
export interface ReadRow {
  file: string;
  row: number;
  cells: Cells;
  /** The file gives this row an id. */
  hasOwnId: boolean;
}

/** Everything known about one table while the files are read. */
export interface TableInProgress {
  rows: ReadRow[];
  /** Rows in the files, usable or not. */
  found: number;
  problems: ProblemLog;
  defaults: DefaultLog;
}

const MAX_VALUE_SHOWN = 60;

export function shown(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return text.length > MAX_VALUE_SHOWN ? `${text.slice(0, MAX_VALUE_SHOWN)}…` : text;
}

/** Reads the rows of one table and logs what is wrong. Rows with an error are left out. */
export function readRows(
  file: string,
  raw: RawTable,
  { table, positions }: Recognition,
  problems: ProblemLog,
): ReadRow[] {
  const contexts = columnContexts(SCHEMAS[table].columns, raw, positions, problems);
  const rows: ReadRow[] = [];
  for (const { row, values, broken } of raw.rows) {
    const at: PlaceOf = (value) => ({ file, row, value: shown(value) });
    if (broken) {
      problems.add({ severity: "error", ...broken }, at());
      continue;
    }
    const cells = readCells(table, values, positions, contexts, at, problems);
    if (!cells || !fixPosition(cells, at, problems)) continue;
    if (table === "neighborhoods") {
      fitAges(cells, at, problems);
      checkPeople(cells, at, problems);
    }
    if (table === "businesses") matchSegment(cells, at, problems);
    if (table === "vacancies") labelUnit(cells);
    if (typeof cells.id === "string") cells.id = toId(cells.id) || undefined;
    rows.push({ file, row, cells, hasOwnId: cells.id !== undefined });
  }
  return rows;
}

type PlaceOf = (value?: unknown) => ProblemPlace;

const PLAIN: ColumnContext = { decimalComma: false, percentPoints: false };

/** The cells of one row, or null when a required one is missing or cannot be read. */
function readCells(
  table: TableId,
  values: readonly unknown[],
  positions: ReadonlyMap<string, number>,
  contexts: ReadonlyMap<string, ColumnContext>,
  at: PlaceOf,
  problems: ProblemLog,
): Cells | null {
  const { columns, singular } = SCHEMAS[table];
  const cells: Cells = {};
  const refused = new Set<string>();
  for (const column of columns) {
    const own = positions.get(column.key);
    const position = own ?? (column.alsoReads ? positions.get(column.alsoReads) : undefined);
    if (position === undefined) continue;
    const { value, issues } = readCell(column, values[position], contexts.get(column.key) ?? PLAIN);
    cells[column.key] = value;
    /* An income of 0 is no mistake where nobody lives, and the default says what stands in for it. */
    if (own === undefined || (value === undefined && column.required && !isNeeded(column, cells))) continue;
    for (const issue of issues) {
      problems.add(column.required ? issue : asWarning(issue, column), at(values[position]), column.key);
      if (column.required && issue.severity === "error") refused.add(column.key);
    }
  }
  for (const column of columns) {
    if (!isNeeded(column, cells) || refused.has(column.key)) continue;
    refused.add(column.key);
    problems.add(
      {
        severity: "error",
        message: `This is empty, and every ${singular} needs it.`,
        fix: `Fill it in. An example is ${column.example}.`,
      },
      at(),
      column.key,
    );
  }
  return refused.size === 0 ? cells : null;
}

/** Some rows can do without: a segment gives the category, and an empty district has no income. */
function isNeeded(column: ColumnDef, cells: Cells): boolean {
  return (
    Boolean(column.required) &&
    cells[column.key] === undefined &&
    column.fallback?.value(cells) === undefined
  );
}

/** A value that cannot be read in an optional column costs the value, not the row. */
function asWarning({ severity, message, fix }: Issue, { fallback }: ColumnDef): Issue {
  if (severity === "warning") return { severity, message, fix };
  const instead = fallback ? "It was treated as missing." : "The cell was left blank.";
  return { severity: "warning", message: `${message} ${instead}`, fix };
}

function columnContexts(
  columns: readonly ColumnDef[],
  { rows, decimalComma }: RawTable,
  positions: ReadonlyMap<string, number>,
  problems: ProblemLog,
): Map<string, ColumnContext> {
  const contexts = new Map<string, ColumnContext>();
  for (const { key, type, partOfWhole } of columns) {
    const position = positions.get(key);
    if (position === undefined) continue;
    const percentPoints =
      type === "share" &&
      !partOfWhole &&
      holdsPercentPoints(rows.map(({ values }) => values[position]), decimalComma);
    if (percentPoints) {
      problems.add(
        { severity: "warning", message: "These numbers were read as percentages, so 36 became 36%." },
        undefined,
        key,
      );
    }
    contexts.set(key, { decimalComma, percentPoints });
  }
  return contexts;
}

function fixPosition(cells: Cells, at: PlaceOf, problems: ProblemLog): boolean {
  const { lat, lng } = cells;
  if (typeof lat !== "number" || typeof lng !== "number") return true;
  const { point, issue } = readPosition(lat, lng);
  if (issue) problems.add(issue, at(`${lat}, ${lng}`), "lat");
  if (!point) return false;
  [cells.lng, cells.lat] = point;
  return true;
}

/** Five shares, percentages or head counts, fitted to exactly 100%. */
function fitAges(cells: Cells, at: PlaceOf, problems: ProblemLog): void {
  const given = AGE_KEYS.map((key) => cells[key]).filter((value) => typeof value === "number");
  const total = given.reduce((sum, value) => sum + value, 0);
  if (given.length === 0) return;
  if (given.length < AGE_KEYS.length || total <= 0) {
    for (const key of AGE_KEYS) cells[key] = undefined;
    problems.add(
      {
        severity: "warning",
        message: "Some of the five age shares are missing, so a typical age mix was used.",
        fix: "Fill in all five age columns.",
      },
      at(),
      AGE_KEYS[0],
    );
    return;
  }
  const isCount = total > 200;
  const sum = total > 2 && !isCount ? total / 100 : total;
  if (!isCount && Math.abs(sum - 1) > 0.02) {
    problems.add(
      {
        severity: "warning",
        message: "The five age shares do not add up to 100%, so they were scaled.",
        fix: "Check that every person is counted in one age group.",
      },
      at(`${Math.round(sum * 100)}%`),
      AGE_KEYS[0],
    );
  }
  if (Math.abs(total - 1) < 1e-9) return;
  const parts = given.map((value) => Math.round((value / total) * 10_000));
  /* What rounding leaves over goes to the largest group, where it shows least. */
  parts[parts.indexOf(Math.max(...parts))] += 10_000 - parts.reduce((sum, part) => sum + part, 0);
  AGE_KEYS.forEach((key, i) => (cells[key] = parts[i] / 10_000));
}

function checkPeople(cells: Cells, at: PlaceOf, problems: ProblemLog): void {
  const { population, households } = cells;
  if (typeof population !== "number" || typeof households !== "number") return;
  if (households === 0) {
    problems.add(
      { severity: "warning", message: "Without households, no resident spending is counted here." },
      at(households),
      "households",
    );
  } else if (households > population) {
    problems.add(
      {
        severity: "warning",
        message: "There are more households than people.",
        fix: "Check whether the two columns were swapped.",
      },
      at(`${households} households, ${population} people`),
      "households",
    );
  }
}

function matchSegment(cells: Cells, at: PlaceOf, problems: ProblemLog): void {
  const { category, segment } = cells;
  if (typeof category !== "string" || typeof segment !== "string") return;
  const expected = SCHEMAS.businesses.columns
    .find(({ key }) => key === "category")
    ?.fallback?.value({ segment });
  if (expected === category) return;
  problems.add(
    {
      severity: "warning",
      message: "The segment belongs to another category, so only the category was kept.",
      fix: "Check which of the two is right.",
    },
    at(`${segment} in ${category}`),
    "segment",
  );
  cells.segment = undefined;
}

/** Briefs print the unit as it stands, so a bare "3" or "#3" needs its word. */
function labelUnit(cells: Cells): void {
  const bare = /^#?\s*(\d+[a-z]?|[a-z]\d*)$/i.exec(String(cells.unit ?? ""));
  if (bare) cells.unit = `Unit ${bare[1]}`;
}

/** What a missing cell became, and in how many rows. */
export interface UsedDefault {
  column: string;
  text: string;
  count: number;
}

export class DefaultLog {
  readonly #counts = new Map<string, UsedDefault>();

  /** Notes the columns that were filled in for one row, once it is sure that the row is used. */
  add(columns: readonly ColumnDef[]): void {
    for (const { key, fallback } of columns) {
      if (!fallback) continue;
      const known = this.#counts.get(key);
      if (known) known.count++;
      else this.#counts.set(key, { column: key, text: fallback.text, count: 1 });
    }
  }

  /** In the order of the columns. */
  list(table: TableId): UsedDefault[] {
    return SCHEMAS[table].columns.flatMap(({ key }) => this.#counts.get(key) ?? []);
  }
}

/**
 * Fills the gaps of a row, column by column, so later defaults can build on earlier ones. Returns
 * the columns that needed it.
 */
export function fillGaps(table: TableId, cells: Cells): ColumnDef[] {
  const filled: ColumnDef[] = [];
  for (const column of SCHEMAS[table].columns) {
    if (cells[column.key] !== undefined || !column.fallback) continue;
    cells[column.key] = column.fallback.value(cells);
    filled.push(column);
  }
  return filled;
}
