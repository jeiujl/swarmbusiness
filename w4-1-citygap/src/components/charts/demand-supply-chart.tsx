"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { CategoryMark, cn } from "@/components/ui";
import * as format from "@/lib/format";
import type { CategoryId } from "@/lib/types";
import { ChartTip } from "./chart-tip";
import { PLOT, SWATCH } from "./plot";

export interface DemandSupplyRow {
  category: CategoryId;
  label: string;
  /** Everything people here spend in the category. */
  demand: number;
  /** What shops here win of it. */
  captured: number;
  /** What a new shop could win. */
  winnable: number;
  /** Share of demand that leaves. */
  leakage: number;
  /** Shops here already have room for everyone. */
  full: boolean;
}

/**
 * Demand against supply, one category per row on one dollar axis. The outline is demand, the solid
 * part is what shops here win and vermilion is what a new shop could win. A row opens to its detail.
 */
export function DemandSupplyChart({
  rows,
  open,
  onToggle,
  renderDetail,
}: {
  rows: DemandSupplyRow[];
  open: CategoryId | null;
  onToggle: (category: CategoryId) => void;
  renderDetail: (category: CategoryId) => ReactNode;
}) {
  const id = useId();
  const axis = Math.max(...rows.map((row) => row.demand), 1);
  const hasFull = rows.some((row) => row.full);
  return (
    <div>
      <Legend hasFull={hasFull} />
      <div aria-hidden="true" className={cn(COLUMNS, "border-b pb-1.5 text-micro text-ink-3")}>
        <span>A year</span>
        <span className="text-right">Winnable</span>
        <span className="text-right">Leaves</span>
        <span />
      </div>
      <ul>
        {rows.map((row) => {
          const expanded = open === row.category;
          return (
            <li key={row.category} className="border-b border-rule-soft">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`${id}-${row.category}`}
                onClick={() => onToggle(row.category)}
                className="group/tip relative block w-full py-2 text-left transition-colors duration-100 hover:bg-hover"
              >
                <span className={cn(COLUMNS, "items-center")}>
                  <span className="flex min-w-0 items-center gap-2 text-body">
                    <CategoryMark
                      category={row.category}
                      size={9}
                      className={cn(row.full ? "text-sage" : "text-ink", "forced-colors:text-[CanvasText]")}
                    />
                    <span className="truncate">{row.label}</span>
                  </span>
                  {row.full ? (
                    <span className="text-right text-caption text-sage-ink">
                      Full<Spoken>,</Spoken>
                    </span>
                  ) : (
                    <span className="figure text-right text-body">
                      {format.money(row.winnable)} <Spoken>winnable,</Spoken>
                    </span>
                  )}
                  <span className="figure text-right text-body">
                    {format.percent(row.leakage)} <Spoken>leaves.</Spoken>
                  </span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={cn(
                      "justify-self-end text-ink-3 transition-transform duration-150",
                      expanded && "rotate-180",
                    )}
                  />
                </span>
                <Spoken>
                  People here spend {format.money(row.demand)} a year and shops here win{" "}
                  {format.money(row.captured)} of it.
                </Spoken>
                <Bar row={row} axis={axis} />
                <ChartTip
                  rows={[
                    { label: "Spent by people here", value: format.money(row.demand) },
                    { label: "Won by shops here", value: format.money(row.captured) },
                    { label: "Winnable by new shops", value: format.money(row.winnable) },
                    {
                      label: "Spent elsewhere either way",
                      value: format.money(row.demand - row.captured - row.winnable),
                    },
                  ]}
                />
              </button>
              <div id={`${id}-${row.category}`} hidden={!expanded}>
                {expanded ? renderDetail(row.category) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {hasFull ? (
        <p className="mt-2.5 text-caption text-ink-2">
          Full means the shops here have room for everyone who shops close to home.
        </p>
      ) : null}
    </div>
  );
}

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_4rem_3rem_1.25rem] gap-x-2";

/** What the column headings and the bar say, for people who hear the row instead of seeing it. */
function Spoken({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}

function Bar({ row, axis }: { row: DemandSupplyRow; axis: number }) {
  const width = (value: number) => `${(value / axis) * 100}%`;
  return (
    <span aria-hidden="true" className={cn("mt-1.5 block h-3", PLOT)}>
      <span
        className="relative block h-full min-w-1 border border-ink"
        style={{ width: width(row.demand) }}
      >
        <span className="absolute inset-0 flex gap-0.5 p-0.5">
          {row.captured > 0 ? (
            <span
              className={row.full ? "bg-sage" : "bg-ink"}
              style={{ flexBasis: `${(row.captured / row.demand) * 100}%` }}
            />
          ) : null}
          {row.winnable > 0 ? (
            <span
              className="bg-signal"
              style={{ flexBasis: `${(row.winnable / row.demand) * 100}%` }}
            />
          ) : null}
        </span>
      </span>
    </span>
  );
}

function Legend({ hasFull }: { hasFull: boolean }) {
  const swatch = cn("mr-1.5 inline-block h-2 w-3.5 align-middle", SWATCH);
  return (
    <ul className="mt-3 mb-4 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-2">
      <li>
        <span aria-hidden="true" className={cn(swatch, "border border-ink")} />
        Spent by people here
      </li>
      <li>
        <span aria-hidden="true" className={cn(swatch, "bg-ink")} />
        Won by shops here
      </li>
      <li>
        <span aria-hidden="true" className={cn(swatch, "bg-signal")} />
        Winnable by new shops
      </li>
      {hasFull ? (
        <li>
          <span aria-hidden="true" className={cn(swatch, "bg-sage")} />
          Won, and already full
        </li>
      ) : null}
    </ul>
  );
}
