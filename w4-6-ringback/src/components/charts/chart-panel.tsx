"use client";

import { ChartColumn, Table2 } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { EmptyState } from "../ui/empty-state";
import { IconButton } from "../ui/icon-button";
import { Panel, PanelHeader } from "../ui/panel";
import { Table, TableBody, TableHead, Td, Th, Tr } from "../ui/table";
import { Legend, type LegendItem } from "./legend";

export interface ChartTable {
  /** What the table lists, for screen readers. */
  caption: string;
  /** The first column names the row. The rest are figures, unless they say otherwise. */
  columns: readonly { label: string; align?: "left" | "right" }[];
  rows: readonly ChartTableRow[];
  /** One more row under a rule, when the column adds up to something. */
  total?: readonly string[];
}

export interface ChartTableRow {
  id: string;
  /** Finished text, one for every column. */
  cells: readonly string[];
  /** Turns the first cell into a link. */
  href?: string;
}

export interface ChartPanelProps {
  /** Says what the chart shows: "Missed calls by day". */
  title: string;
  /** What to see in it, in one sentence. */
  description?: ReactNode;
  legend?: readonly LegendItem[];
  /** The same numbers as a table. Every chart has one. */
  table: ChartTable;
  /** Shown in place of the chart while there is nothing to draw. */
  empty?: { title: string; children: ReactNode } | false;
  className?: string;
  children: ReactNode;
}

/**
 * A chart on a sheet of paper, with its table a press away. The table takes the chart's place and
 * scrolls inside it, so nothing on the page moves.
 */
export function ChartPanel({
  title,
  description,
  legend,
  table,
  empty,
  className,
  children,
}: ChartPanelProps) {
  const id = useId();
  const [asTable, setAsTable] = useState(false);
  if (empty) {
    return (
      <Panel aria-labelledby={id} className={className}>
        <PanelHeader id={id} title={title} />
        <EmptyState {...empty} />
      </Panel>
    );
  }
  return (
    <Panel aria-labelledby={id} className={cn("relative", className)}>
      {/* The button sits in the corner by itself, or a long description would push it to a new line. */}
      <PanelHeader id={id} title={title} description={description} className="pr-14" />
      <IconButton
        label={asTable ? "Show the chart" : "Show the numbers as a table"}
        aria-describedby={id}
        icon={asTable ? ChartColumn : Table2}
        onClick={() => setAsTable(!asTable)}
        className="absolute top-1.5 right-2 print:hidden"
      />
      <div className="relative flex min-h-48 flex-1 flex-col">
        <div className={cn("flex flex-1 flex-col p-4", asTable && "invisible")}>
          {legend && <Legend items={legend} className="mb-3" />}
          {children}
        </div>
        {asTable && (
          <div
            role="region"
            aria-labelledby={id}
            tabIndex={0}
            className="absolute inset-0 scroll-thin overflow-y-auto rounded-b-md [--table-top:0px]"
          >
            <DataTable {...table} />
          </div>
        )}
      </div>
    </Panel>
  );
}

function DataTable({ caption, columns, rows, total }: ChartTable) {
  const alignOf = (index: number) => columns[index]?.align ?? (index === 0 ? "left" : "right");
  return (
    <Table caption={caption}>
      <TableHead>
        {columns.map((column, index) => (
          <Th key={column.label} align={alignOf(index)}>
            {column.label}
          </Th>
        ))}
      </TableHead>
      <TableBody>
        {rows.map((row) => (
          <Tr key={row.id}>
            {row.cells.map((cell, index) => (
              <Td key={index} align={alignOf(index)} className="py-2">
                {index === 0 && row.href ? (
                  <Link
                    href={row.href}
                    prefetch={false}
                    className="stretch-target underline-offset-2 hover:underline"
                  >
                    {cell}
                  </Link>
                ) : (
                  cell
                )}
              </Td>
            ))}
          </Tr>
        ))}
      </TableBody>
      {total && (
        <tfoot>
          <tr>
            {total.map((cell, index) => (
              <td
                key={index}
                className={cn(
                  "sticky bottom-0 border-t border-edge bg-white px-3 py-2 font-semibold first:pl-4 last:pr-4",
                  alignOf(index) === "right" && "text-right tabular-nums",
                )}
              >
                {cell}
              </td>
            ))}
          </tr>
        </tfoot>
      )}
    </Table>
  );
}
