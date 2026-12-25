import { StatusTag } from "@/components/ui/status-tag";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import type { OpenJob, ReportJob } from "@/lib/report";

export interface ReportTableProps {
  /** Names the table for screen readers. */
  caption: string;
  rows: readonly (ReportJob | OpenJob)[];
  /** Printed under the last row. */
  total?: { label: string; value: number };
}

const LETTER = {
  /** Wide enough for the longest place, kind of job and status in the demo, so nothing is cut short. */
  row: "@[780px]/paper:grid-cols-[82px_52px_74px_108px_minmax(0,1fr)_106px_70px] @[780px]/paper:gap-x-2.5",
  cell: "@[780px]/paper:col-auto @[780px]/paper:row-auto @[780px]/paper:truncate @[780px]/paper:text-ink",
};

/**
 * One line a job on paper, each exactly as tall as the page plan expects. On a narrow screen the same
 * cells fold into three short lines with the value on the right. A grid in both, so the roles are
 * spelled out.
 */
export function ReportTable({ caption, rows, total }: ReportTableProps) {
  const open = rows.some((row) => "status" in row);
  return (
    <div role="table" aria-label={caption} className="text-base @[780px]/paper:text-sm">
      <div role="rowgroup" className="@max-[780px]/paper:sr-only">
        <div
          role="row"
          className={cn(
            "grid items-center gap-x-3 text-muted @[780px]/paper:h-(--columns) @[780px]/paper:border-b @[780px]/paper:border-steel-400",
            LETTER.row,
          )}
        >
          {["Call", "Job", "Customer", "Area", "Kind of job", open ? "Status" : "Tech"].map(
            (name) => (
              <span key={name} role="columnheader">
                {name}
              </span>
            ),
          )}
          <span role="columnheader" className="text-right">
            Estimate
          </span>
        </div>
      </div>
      <div role="rowgroup">
        {rows.map((row) => (
          <div
            key={row.id}
            role="row"
            className={cn(
              "grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-b border-line py-2.5 @[780px]/paper:h-(--row) @[780px]/paper:gap-y-0 @[780px]/paper:border-steel-100 @[780px]/paper:py-0",
              LETTER.row,
            )}
          >
            <span role="cell" className={cn("col-start-1 row-start-2 text-muted", LETTER.cell)}>
              {row.date}
            </span>
            <span
              role="cell"
              className={cn("col-start-1 row-start-3 font-mono text-xs text-muted", LETTER.cell)}
            >
              {row.id}
            </span>
            <span role="cell" className={cn("col-start-2 row-start-2", LETTER.cell)}>
              {row.customer}
            </span>
            <span
              role="cell"
              className={cn("col-span-2 col-start-2 row-start-3 text-muted", LETTER.cell)}
            >
              {row.area}
            </span>
            <span
              role="cell"
              className={cn(
                "col-span-2 col-start-1 row-start-1 font-semibold @[780px]/paper:font-normal",
                LETTER.cell,
              )}
            >
              {row.kind}
            </span>
            <span
              role="cell"
              className={cn(
                "col-start-3 row-start-2 text-right text-muted",
                LETTER.cell,
                "@[780px]/paper:text-left",
              )}
            >
              {"status" in row ? <StatusTag status={row.status} plain /> : row.tech}
            </span>
            <span
              role="cell"
              className={cn(
                "col-start-3 row-start-1 justify-self-end font-semibold tabular-nums",
                LETTER.cell,
              )}
            >
              {money(row.value)}
            </span>
          </div>
        ))}
      </div>
      {total && (
        <div role="rowgroup">
          <div
            role="row"
            className="flex items-center justify-between gap-3 border-t-2 border-navy-950 py-2.5 text-md font-semibold @[780px]/paper:h-(--total) @[780px]/paper:py-0"
          >
            <span role="cell" aria-colspan={6}>
              {total.label}
            </span>
            <span role="cell" className="tabular-nums">
              {money(total.value)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
