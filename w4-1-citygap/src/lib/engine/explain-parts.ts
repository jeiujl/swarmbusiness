import { integer, quantity } from "../format";
import type {
  CategoryModel,
  ExplainInput,
  ExplainLine,
  ExplainTable,
  SpendingProfile,
  ValueUnit,
} from "../types";
import type { Assumptions } from "./assumptions";
import { scale, sum } from "./math";

/** Building blocks for "How this was calculated". Sums are written with the figures people see. */

export function fromData(label: string, value: number | string, unit: ValueUnit, note?: string): ExplainInput {
  return { label, value, unit, source: "dataset", ...(note ? { note } : null) };
}

export function assumed(label: string, value: number, unit: ValueUnit, note?: string): ExplainInput {
  return { label, value, unit, source: "assumption", ...(note ? { note } : null) };
}

export function derived(
  label: string,
  value: number | null,
  unit: ValueUnit,
  step?: string,
  note?: string,
): ExplainInput {
  return {
    label,
    value: value !== null && Number.isFinite(value) ? value : null,
    unit,
    source: "derived",
    ...(step ? { step } : null),
    ...(note ? { note } : null),
  };
}

export function line(label: string, worked: string, value: number, unit: ValueUnit): ExplainLine {
  return { label, worked, value, unit };
}

/* Figures as they are written inside a sum. */
export const usd = (value: number) => quantity(value, "money");
export const cents = (value: number) => quantity(value, "price");
export const pct = (value: number) => quantity(value, "percent");
export const num = (value: number) => quantity(value, "ratio");
export const count = (value: number) => quantity(value, "count");
export const meters = (value: number) => integer(value);
export const tenth = (value: number) => num(Math.round(value * 10) / 10);

/** From the data where the neighborhood has a spending row, from the settings where it has none. */
export function spendingInput(
  label: string,
  { category, spendPerHousehold }: CategoryModel,
  spending: SpendingProfile | undefined,
): ExplainInput {
  return spending?.perHousehold[category] === undefined
    ? assumed(label, spendPerHousehold, "money", "No figure in the data for this neighborhood")
    : fromData(label, spendPerHousehold, "money");
}

/** How a neighborhood's income moves its spending. Without an income there is nothing to work out. */
export function incomeLines(
  label: string,
  { category, incomeAdjustment }: CategoryModel,
  income: number,
  { incomeAdjustmentBounds: { min, max }, referenceIncome, categories }: Assumptions,
): ExplainLine[] {
  if (!(income > 0)) return [];
  const { incomeElasticity } = categories[category];
  return [
    line(
      `${label}, kept between ${num(min)} and ${num(max)}`,
      `min(${num(max)}, max(${num(min)}, (${usd(income)} ÷ ${usd(referenceIncome)}) ^ ${num(incomeElasticity)}))`,
      incomeAdjustment,
      "ratio",
    ),
  ];
}

/** `scale` written out and multiplied by its weight. Beyond either end it earns all or nothing. */
export function scaledSum(
  value: number,
  { from, to }: { from: number; to: number },
  weight: number,
  show: (value: number) => string,
): string {
  const points = num(weight * 100);
  const position = scale(value, from, to);
  if (position === 0 || position === 1) return `${position} × ${points}`;
  if (from === 0) return `${show(value)} ÷ ${show(to)} × ${points}`;
  return from < to
    ? `(${show(value)} − ${show(from)}) ÷ (${show(to)} − ${show(from)}) × ${points}`
    : `(${show(from)} − ${show(value)}) ÷ (${show(from)} − ${show(to)}) × ${points}`;
}

/** Keeps the largest rows by their last column and adds the others together. */
export function largestFirst(
  table: Omit<ExplainTable, "total"> & { totalLabel: string },
  shown: number,
  others: (count: number) => string,
): ExplainTable {
  const { totalLabel, rowHeading, columns } = table;
  const last = columns.length - 1;
  const amount = (row: ExplainTable["rows"][number]) => row.values[last] ?? 0;
  const rows = [...table.rows].sort((a, b) => amount(b) - amount(a));
  /* One hidden row would take the same space as the row itself. */
  const visible = rows.length <= shown + 1 ? rows : rows.slice(0, shown);
  const rest = rows.slice(visible.length);
  return {
    rowHeading,
    columns,
    rows:
      rest.length === 0
        ? visible
        : [
            ...visible,
            {
              label: others(rest.length),
              values: columns.map((_, i) => (i === last ? sum(rest.map(amount)) : null)),
            },
          ],
    total: { label: totalLabel, value: sum(rows.map(amount)) },
  };
}
