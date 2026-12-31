import type { ErpColumn, ErpLayout } from "@/lib/export/erp";

/** Changing a layout, and what to look at before the first import. */

export function moved<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export const sameLayout = (a: ErpLayout, b: ErpLayout): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Names used more than once, the way they were typed the first time. */
function repeated(names: string[]): string[] {
  const keys = names.map((name) => name.trim().toLowerCase());
  return names.filter((_, i) => keys[i] !== "" && keys.indexOf(keys[i]) === i && keys.lastIndexOf(keys[i]) !== i);
}

const NEEDED: { fields: ErpColumn["field"][]; missing: string }[] = [
  { fields: ["itemId", "partNumber"], missing: "No column says which item it is. Add the item ID or the part number." },
  { fields: ["quantity"], missing: "No column has the quantity." },
  { fields: ["accountId", "accountName"], missing: "No column says whose order it is. Add the account ID." },
  {
    fields: ["quoteNumber", "customerPo"],
    missing: "Nothing tells one order from the next. Add the quote number, so lines stay together.",
  },
  {
    fields: ["hold", "holdReason"],
    missing: "Orders from accounts on hold are not marked. Add the hold column, or someone has to remember.",
  },
  // A layout keeps the columns it was saved with, so one from before there was a revision has none.
  {
    fields: ["revision"],
    missing: "Nothing tells a changed quote from the one it replaces. Add the revision. Layouts saved before it existed do not get it by themselves.",
  },
];

/** What an import is likely to refuse or get wrong, in the order to deal with it. */
export function layoutProblems({ columns, header }: Pick<ErpLayout, "columns" | "header">): string[] {
  if (columns.length === 0) return ["There are no columns in the file yet."];
  const names = columns.map((column) => column.header);
  const nameless = names.flatMap((name, i) => (name.trim() === "" ? [i + 1] : []));
  return [
    ...NEEDED.filter(({ fields }) => !columns.some(({ field }) => fields.includes(field))).map(({ missing }) => missing),
    ...(header && nameless.length > 0
      ? [`${nameless.length === 1 ? "Column" : "Columns"} ${nameless.join(", ")} ${nameless.length === 1 ? "has" : "have"} no name.`]
      : []),
    ...(header ? repeated(names).map((name) => `More than one column is called “${name.trim()}”.`) : []),
  ];
}
