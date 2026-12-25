import type { Business, Neighborhood, SpendingProfile, TableId, Vacancy } from "../../types";

/** What a column holds, and so how its cells are read, checked and written. */
export type ColumnType =
  | "text"
  | "integer"
  | "number"
  | "money"
  | "share"
  | "latitude"
  | "longitude"
  | "choice"
  | "choices"
  | "list";

export type CellValue = string | number | readonly string[];

/** One row, keyed by column. A missing cell is undefined. */
export type Cells = Record<string, CellValue | undefined>;

export interface ColumnDef {
  /** The name templates and exports write. */
  key: string;
  type: ColumnType;
  required?: boolean;
  unit?: string;
  example: string;
  description: string;
  /** Other headers that mean the same. Case, spaces and punctuation do not matter. */
  aliases: readonly string[];
  /** For a choice: every accepted value, with other words people use for it. */
  options?: Readonly<Record<string, readonly string[]>>;
  /** Values outside these are refused. */
  min?: number;
  max?: number;
  /** Values outside this range are kept and pointed out. */
  usual?: readonly [low: number, high: number];
  /** The likely mistake behind an odd value, and what to write instead. */
  hint?: string;
  maxLength?: number;
  /** Longest list a screen or a one-page brief has room for. */
  maxItems?: number;
  /** What stands in for a missing cell. The review counts how often it was needed. */
  fallback?: { text: string; value: (cells: Cells) => CellValue | undefined };
  /** Without a header of its own, this column also looks in that one, and takes only what it knows. */
  alsoReads?: string;
  /** Read together with the columns beside it, which share a scale and are fitted to 100%. */
  partOfWhole?: boolean;
}

export interface TableRecords {
  neighborhoods: Neighborhood;
  spending: SpendingProfile;
  businesses: Business;
  vacancies: Vacancy;
}

export interface TableSchema<T extends TableId = TableId> {
  id: T;
  label: string;
  singular: string;
  plural: string;
  /** What one row stands for. */
  row: string;
  /** More rows than this are refused, to keep the page responsive. */
  maxRows: number;
  columns: readonly ColumnDef[];
  toRecord: (cells: Cells) => TableRecords[T];
  toCells: (record: TableRecords[T]) => Cells;
}

/* Cells are checked against the column definitions before a record is built from them. */

export function textOf(cells: Cells, key: string): string {
  const value = cells[key];
  if (typeof value !== "string") throw new TypeError(`No text in ${key}`);
  return value;
}

export function numberOf(cells: Cells, key: string): number {
  const value = cells[key];
  if (typeof value !== "number") throw new TypeError(`No number in ${key}`);
  return value;
}

export function listOf(cells: Cells, key: string): string[] {
  const value = cells[key];
  return Array.isArray(value) ? [...value] : [];
}

export function has(cells: Cells, key: string): boolean {
  return cells[key] !== undefined;
}
