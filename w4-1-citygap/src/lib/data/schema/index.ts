import type { TableId } from "../../types";
import { BUSINESSES } from "./businesses";
import { NEIGHBORHOODS } from "./neighborhoods";
import { SPENDING } from "./spending";
import type { TableSchema } from "./types";
import { VACANCIES } from "./vacancies";

/**
 * The four tables of a dataset, column by column. The importer, the exports, the templates, the
 * Data page and docs/DATA.md all read this, so they cannot disagree.
 */
export const SCHEMAS: { [T in TableId]: TableSchema<T> } = {
  neighborhoods: NEIGHBORHOODS,
  spending: SPENDING,
  businesses: BUSINESSES,
  vacancies: VACANCIES,
};

export { describeColumn, isNumeric, type ColumnNote } from "./describe";
export { AGE_KEYS } from "./neighborhoods";
export * from "./types";
