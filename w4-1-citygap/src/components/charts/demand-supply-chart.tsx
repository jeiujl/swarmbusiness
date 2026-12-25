"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { CategoryMark, cn } from "@/components/ui";
import * as format from "@/lib/format";
import type { CategoryId } from "@/lib/types";
import { ChartTip } from "./chart-tip";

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
  return (
    <div>
      <Legend hasFull={rows.some((row) => row.full)} />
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
                aria-label={describe(row)}
                onClick={() => onToggle(row.category)}
                className="group/tip relative block w-full py-2 text-left transition-colors duration-100 hover:bg-hover"
              >
                <span className={cn(COLUMNS, "items-center")}>
                  <span className="flex min-w-0 items-center gap-2 text-body">
                    <CategoryMark
                      category={row.category}
                      size={9}
                      className={row.full ? "text-sage" : "text-ink"}
                    />
                    <span className="truncate">{row.label}</span>
                  </span>
                  {row.full ? (
                    <span className="text-right text-caption text-sage-ink">Full</span>
                  ) : (
                    <span className="figure text-right text-body">{format.money(row.winnable)}</span>
                  )}
                  <span className="figure text-right text-body">{format.percent(row.leakage)}</span>
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={cn(
                      "justify-self-end text-ink-3 transition-transform duration-150",
                      expanded && "rotate-180",
                    )}
                  />
                </span>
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
    </div>
  );
}

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_4rem_3rem_1.25rem] gap-x-2";

function describe({ label, demand, captured, winnable, leakage, full }: DemandSupplyRow): string {
  const chance = full
    ? "Shops here have room for everyone."
    : `A new shop could win ${format.money(winnable)}.`;
  return `${label}. People here spend ${format.money(demand)} a year and shops here win ${format.money(
    captured,
  )} of it, so ${format.percent(leakage)} leaves. ${chance} Show the arithmetic.`;
}

function Bar({ row, axis }: { row: DemandSupplyRow; axis: number }) {
  const width = (value: number) => `${(value / axis) * 100}%`;
  return (
    <span aria-hidden="true" className="mt-1.5 block h-3">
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
  const swatch = "mr-1.5 inline-block h-2 w-3.5 align-middle";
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
