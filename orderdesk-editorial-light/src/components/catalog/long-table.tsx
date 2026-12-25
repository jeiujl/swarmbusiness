"use client";

import clsx from "clsx";
import type { ReactNode } from "react";
import type { VisibleRows } from "./use-visible-rows";

/*
 * A table of any length. Only the rows on screen are drawn and the rest is kept
 * as empty space, so every row has the one height in --row: say which with
 * [--row:...] and @max-[60rem]:[--row:...] in className. The table measures the
 * room it has, not the window, and folds into one block a row below 60rem. The
 * roles are written out because a folded table is no longer one to the browser.
 */

export const LONG_ROW = clsx(
  "relative h-(--row) transition-colors",
  "@max-[60rem]:grid @max-[60rem]:content-center @max-[60rem]:gap-x-4 @max-[60rem]:border-b @max-[60rem]:border-line @max-[60rem]:px-2",
);
export const LONG_CELL =
  "border-b border-line px-3 align-middle @max-[60rem]:block @max-[60rem]:border-0 @max-[60rem]:p-0";
/** For the class of a column head, which stays in view over the rows. */
export const LONG_HEAD = "sticky top-0 z-1 bg-paper";
/** Its height, for useVisibleRows. */
export const LONG_HEAD_HEIGHT = 37;

/** Stands in for the rows above or below the ones drawn. */
const Gap = ({ rows, columns }: { rows: number; columns: number }) =>
  rows > 0 ? (
    <tr aria-hidden="true" className="@max-[60rem]:block" style={{ height: `calc(var(--row) * ${rows})` }}>
      <td colSpan={columns} className="p-0" />
    </tr>
  ) : null;

export function LongTable({
  label,
  rows,
  columns,
  heads,
  folded,
  visible: { ref, from, to },
  className,
  children,
}: {
  label: string;
  /** How many there are, drawn or not. */
  rows: number;
  /** How many columns it has unfolded. */
  columns: number;
  /** The column heads, as Th. */
  heads: ReactNode;
  /** The names a screen reader gets once it is folded. */
  folded: string[];
  visible: VisibleRows;
  /** Sets --row. */
  className: string;
  /** The rows between visible.from and visible.to, each with its aria-rowindex. */
  children: ReactNode;
}) {
  return (
    <table
      role="table"
      aria-label={label}
      aria-rowcount={rows + 1}
      className={clsx("w-full table-fixed border-separate border-spacing-0 @max-[60rem]:block", className)}
    >
      <thead role="rowgroup" className="@max-[60rem]:block">
        <tr role="row" aria-rowindex={1} className="@max-[60rem]:hidden">
          {heads}
        </tr>
        <tr role="row" aria-rowindex={1} className="sr-only @min-[60rem]:hidden">
          {folded.map((name) => (
            <th key={name} role="columnheader" scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" ref={ref} className="@max-[60rem]:block">
        <Gap rows={from} columns={columns} />
        {children}
        <Gap rows={rows - to} columns={columns} />
      </tbody>
    </table>
  );
}
