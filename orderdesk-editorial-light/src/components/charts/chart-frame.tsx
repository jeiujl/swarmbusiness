"use client";

import { useId, useState, type ReactNode } from "react";
import clsx from "clsx";
import { Button, Table, Td, Th } from "@/components/ui";

export interface ChartTable {
  head: string[];
  /** Written out as they should be read. The first column is text, the rest are numbers. */
  rows: string[][];
}

/**
 * A chart, or several that share one table, with its title and the same numbers
 * as a table one click away.
 */
export function ChartFrame({
  title,
  note,
  table,
  children,
  className,
}: {
  title: string;
  /** One line: what is counted and where it comes from. */
  note?: ReactNode;
  table: ChartTable;
  children: ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={id} className={clsx("min-w-0", className)}>
      <div className="flex items-start justify-between gap-4 pb-4">
        <div className="min-w-0">
          <h3 id={id} className="text-body font-medium">
            {title}
          </h3>
          {note ? <p className="max-w-[70ch] pt-0.5 text-small text-ink-2">{note}</p> : null}
        </div>
        <Button
          variant="quiet"
          size="sm"
          aria-label={`${asTable ? "Show as chart" : "Show as table"}: ${title}`}
          onClick={() => setAsTable(!asTable)}
          className="-mr-2.5"
        >
          {asTable ? "Show as chart" : "Show as table"}
        </Button>
      </div>
      {asTable ? (
        <Table>
          <thead>
            <tr>
              {table.head.map((head, i) => (
                <Th key={head} align={i === 0 ? "left" : "right"}>
                  {head}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row[0]}>
                {row.map((cell, i) => (
                  <Td key={table.head[i]} align={i === 0 ? "left" : "right"}>
                    {cell}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      ) : (
        children
      )}
    </section>
  );
}
