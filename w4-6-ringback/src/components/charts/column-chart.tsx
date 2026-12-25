"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { count, plural } from "@/lib/format";
import { ChartTooltip } from "./chart-tooltip";
import {
  ColumnDrawing,
  topOf,
  totalOf,
  type ChartColumn,
  type ColumnDrawingProps,
} from "./column-drawing";
import type { LegendItem } from "./legend";
import { useMarks } from "./use-marks";

export interface ColumnChartProps extends Omit<
  ColumnDrawingProps,
  "label" | "active" | "children"
> {
  /** What is counted, for one and for many: `["missed call", "missed calls"]`. */
  unit: readonly [one: string, many: string];
  /** What the links do: "Open these calls". */
  linkLabel?: string;
}

/** Counts over time, stacked by series. Give it a `Legend` when there are two or more. */
export function ColumnChart({ unit, linkLabel, ...drawing }: ColumnChartProps) {
  const { series, columns } = drawing;
  const marks = useMarks({ columns: columns.length, start: columns.length - 1 });
  const looking = marks.active === null ? undefined : columns[marks.active];
  const top = topOf(columns);

  return (
    <>
      <ColumnDrawing {...drawing} active={marks.active}>
        <ul {...marks.plotProps} className="absolute inset-0 flex touch-pan-y">
          {columns.map((column, index) => {
            const mark = {
              ...marks.markProps(index),
              "aria-label": describe(column, unit, series),
              className: "relative block size-full outline-none",
              // An empty line on top of the column, which is where the tooltip belongs.
              children: (
                <span
                  className="absolute inset-x-0"
                  style={{ bottom: `${(totalOf(column) / top) * 100}%` }}
                />
              ),
            };
            return (
              <li
                key={column.id}
                className="min-w-0 flex-1 has-focus-visible:z-1 has-focus-visible:outline-2 has-focus-visible:outline-(--ring)"
              >
                {column.href ? (
                  <Link href={column.href} prefetch={false} {...mark} />
                ) : (
                  <span role="img" {...mark} />
                )}
              </li>
            );
          })}
        </ul>
      </ColumnDrawing>

      {linkLabel && (
        <p
          className={cn(
            "min-h-11 items-center justify-between gap-3 text-sm pointer-coarse:flex",
            marks.touched ? "flex" : "hidden",
          )}
        >
          {looking ? (
            <>
              <span aria-hidden="true">{describe(looking, unit, series)}</span>
              {looking.href && (
                <Link
                  href={looking.href}
                  // The tap that follows this link must not count as a tap outside the plot.
                  onPointerDown={(event) => event.stopPropagation()}
                  className="grid h-11 shrink-0 place-items-center font-medium text-hivis-700 underline underline-offset-2"
                >
                  {linkLabel}
                </Link>
              )}
            </>
          ) : (
            <span className="text-muted">Tap a column to see its numbers.</span>
          )}
        </p>
      )}

      {looking && (
        <ChartTooltip
          anchor={() => marks.elementOf(marks.active ?? 0)?.firstElementChild ?? null}
          title={looking.title}
          lines={
            series.length === 1
              ? [{ value: count(totalOf(looking)), label: nameOf(totalOf(looking), unit) }]
              : [
                  { value: count(totalOf(looking)), label: nameOf(totalOf(looking), unit) },
                  ...series.map(({ label, fill }, index) => ({
                    fill,
                    value: count(looking.values[index] ?? 0),
                    label: label.toLowerCase(),
                  })),
                ]
          }
          hint={looking.href && !marks.touched && linkLabel ? linkLabel : undefined}
        />
      )}
    </>
  );
}

const nameOf = (value: number, [one, many]: ColumnChartProps["unit"]) => (value === 1 ? one : many);

function describe(
  column: ChartColumn,
  [one, many]: ColumnChartProps["unit"],
  series: readonly LegendItem[],
): string {
  const all = totalOf(column);
  if (all === 0) return `${column.title}: no ${many}.`;
  const parts = series.map(
    ({ label }, index) => `${count(column.values[index] ?? 0)} ${label.toLowerCase()}`,
  );
  const split = series.length > 1 ? `, ${parts.join(" and ")}` : "";
  return `${column.title}: ${plural(all, one, many)}${split}.`;
}
