import { cn } from "@/components/ui";
import * as format from "@/lib/format";
import type { ExplainTable, ValueUnit } from "@/lib/types";

/** The rows behind a total. In a narrow panel each name takes its own line above its figures. */
export function SourceTable({ rowHeading, columns, rows, total }: ExplainTable) {
  const template = `repeat(${columns.length}, auto)`;
  const show = columns.map(({ unit }, i) => formatter(unit, rows.map(({ values }) => values[i])));
  const row = "col-span-full grid grid-cols-subgrid items-baseline gap-y-0.5 border-b border-rule-soft py-1.5";
  const name = cn("text-left font-normal", columns.length > 2 && "max-@md:col-span-full");
  const cell = "text-right";
  return (
    <div
      role="table"
      className="mt-3 grid gap-x-3 text-caption"
      style={{ gridTemplateColumns: `minmax(0, 1fr) ${template}` }}
    >
      <div role="row" className={cn(row, "items-end border-rule-strong text-micro text-ink-3")}>
        <span role="columnheader" className={name}>
          {rowHeading}
        </span>
        {columns.map(({ label }, i) => (
          <span key={label} role="columnheader" className={cell} style={startAt(i)}>
            {label}
          </span>
        ))}
      </div>
      {rows.map(({ label, detail, values }) => (
        <div key={`${label} ${detail ?? ""}`} role="row" className={row}>
          <span role="rowheader" className={name}>
            {label}
            {detail ? <span className="text-ink-3">, {detail}</span> : null}
          </span>
          {values.map((value, i) => (
            <span key={columns[i].label} role="cell" className={cn(cell, "figure")} style={startAt(i)}>
              {value === null ? "" : show[i](value)}
            </span>
          ))}
        </div>
      ))}
      <div role="row" className={cn(row, "border-0 font-medium")}>
        <span role="rowheader" className="col-span-2 text-left">
          {total.label}
        </span>
        <span role="cell" className={cn(cell, "figure col-start-3 -col-end-1")}>
          {format.quantity(total.value, columns[columns.length - 1].unit)}
        </span>
      </div>
    </div>
  );
}

/** Percentages in a column share their decimals, so that the points line up. */
function formatter(unit: ValueUnit, values: (number | null)[]): (value: number) => string {
  if (unit !== "percent") return (value) => format.quantity(value, unit);
  const decimals = values.map((value) =>
    value === null ? 0 : (format.quantity(value, unit).split(".")[1]?.length ?? 1) - 1,
  );
  const digits = Math.max(...decimals) as 0 | 1 | 2;
  return (value) => format.percent(value, digits);
}

/** Figures keep their column whether or not the name sits on the same line. */
function startAt(index: number) {
  return { gridColumnStart: index + 2 };
}
