import * as format from "../../format";
import { SCHEMAS } from "../schema";
import type { TableChange } from "./combine";
import type { ImportReview, ReviewedTable } from "./review";
import type { UsedDefault } from "./rows";

/*
 * What a review says in short. It stands apart from `review.ts`, so a page can use it without
 * loading the CSV parser.
 */

/** "All 437 rows can be used." */
export function rowsInShort(tables: readonly Pick<ReviewedTable, "found" | "usable">[]): string {
  const { found, usable } = totalOf(tables);
  const left = found - usable;
  if (found === 1) return usable === 1 ? "The row can be used." : "The row cannot be used.";
  if (left === 0) return `All ${format.integer(found)} rows can be used.`;
  if (usable === 0) return `None of the ${format.integer(found)} rows can be used.`;
  return `${format.integer(usable)} of ${format.integer(found)} rows can be used. ${left === 1 ? "The other one has an error" : `The other ${format.integer(left)} have errors`} and will be left out.`;
}

/** What the button says, and the message once it is done, in the same words. */
export function importWords({ tables }: ImportReview): { action: string; done: string } {
  const { found, usable } = totalOf(tables);
  const [{ table }] = tables;
  const { singular, plural } = SCHEMAS[table];
  const what =
    usable < found
      ? `the ${usable === 1 ? "good row" : `${format.integer(usable)} good rows`}`
      : tables.length === 1
        ? format.plural(usable, singular, plural)
        : format.plural(tables.length, "table");
  return { action: `Import ${what}`, done: `Imported ${what}` };
}

/** What happens to one table, before the details in its notes. */
export function changeInShort({ kind, before, after }: TableChange): string {
  if (kind === "new") return "From your file.";
  if (before === 0) return "Still empty.";
  if (kind === "kept") return "Stays as it is.";
  return after === 0 ? "Nothing of it fits the new neighborhoods." : "Matched to the new neighborhoods.";
}

/** Columns that were filled in the same way and equally often, such as the five age groups. */
export function groupDefaults(
  defaults: readonly UsedDefault[],
): { columns: string[]; text: string; count: number }[] {
  const groups = new Map<string, { columns: string[]; text: string; count: number }>();
  for (const { column, text, count } of defaults) {
    const key = `${count} ${text}`;
    const group = groups.get(key);
    if (group) group.columns.push(column);
    else groups.set(key, { columns: [column], text, count });
  }
  return [...groups.values()];
}

function totalOf(tables: readonly Pick<ReviewedTable, "found" | "usable">[]) {
  return tables.reduce(
    (sum, { found, usable }) => ({ found: sum.found + found, usable: sum.usable + usable }),
    { found: 0, usable: 0 },
  );
}
