"use client";

import { memo, useRef, type ReactNode } from "react";
import { Checkbox, cn, UseIcon } from "@/components/ui";
import { USES } from "@/lib/catalog";
import * as format from "@/lib/format";
import type { LeaderboardScope, RankedRow } from "@/lib/report/leaderboard-view";
import {
  BriefLink,
  fitLabel,
  rentUplift,
  rowKey,
  SaveButton,
  ScoreBar,
  spaceFacts,
  StorefrontLink,
} from "./row-parts";
import { useRowWindow } from "./use-row-window";

/** The table for screens too narrow for its columns. Every entry has the same height. */
export function LeaderboardList({
  rows,
  scope,
  picked,
  onPick,
}: {
  rows: RankedRow[];
  scope: LeaderboardScope;
  picked: ReadonlySet<string>;
  onPick: (row: RankedRow, picked: boolean) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  const { first, end, rowHeight } = useRowWindow(list, rows.length);
  return (
    <ul
      ref={list}
      aria-label="Opportunity leaderboard"
      className="border-t border-ink"
      style={{ paddingTop: first * rowHeight, paddingBottom: (rows.length - end) * rowHeight }}
    >
      {rows.slice(first, end).map((row, i) => {
        const key = rowKey(row);
        return (
          <Entry
            key={key}
            row={row}
            position={first + i + 1}
            total={rows.length}
            scope={scope}
            picked={picked.has(key)}
            onPick={onPick}
          />
        );
      })}
    </ul>
  );
}

const Entry = memo(function Entry({
  row,
  position,
  total,
  scope,
  picked,
  onPick,
}: {
  row: RankedRow;
  position: number;
  total: number;
  scope: LeaderboardScope;
  picked: boolean;
  onPick: (row: RankedRow, picked: boolean) => void;
}) {
  return (
    <li
      data-row=""
      aria-posinset={position}
      aria-setsize={total}
      className={cn(
        "grid h-55 grid-cols-[2rem_minmax(0,1fr)] gap-y-2.5 overflow-hidden border-b px-4 pt-3.5 md:h-32 md:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1.15fr)] md:gap-x-4",
        picked && "bg-pressed",
      )}
    >
      <span className="figure pt-px text-ink-2">{format.integer(row.place)}</span>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <StorefrontLink row={row} className="block truncate text-lead font-medium" />
            <p className="truncate text-caption text-ink-2">
              {row.neighborhoodName}, {row.district}
            </p>
          </div>
          <Score row={row} />
        </div>
        <p className="mt-2 flex items-center gap-2 truncate">
          <UseIcon use={row.use} size={17} />
          <span className="truncate font-medium">{USES[row.use].label}</span>
          <span className="shrink-0 text-caption text-ink-2">{fitLabel(row, scope)}</span>
        </p>
      </div>
      <div className="min-w-0 max-md:col-start-2">
        <dl className="grid grid-cols-[1.35fr_1fr_1fr] gap-x-3 gap-y-1.5">
          <Fact label="Sales a year">{format.moneyRange(row.revenueLow, row.revenueHigh)}</Fact>
          <Fact label="Unmet won">{format.money(row.unmetCaptured)}</Fact>
          <Fact label="Payback">{format.payback(row.paybackMonths)}</Fact>
          <Fact label="Rent share of sales">{format.percent(row.rentRatio, 1)}</Fact>
          <Fact label="Rent uplift">{rentUplift(row)}</Fact>
          <Fact label="Vacant for">{format.days(row.daysVacant)}</Fact>
        </dl>
        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="truncate text-caption text-ink-2">{spaceFacts(row)}</p>
          <div className="flex items-center gap-2 pointer-coarse:gap-4">
            <SaveButton row={row} />
            <BriefLink row={row} />
            <Checkbox checked={picked} onChange={(checked) => onPick(row, checked)}>
              <span className="sr-only">
                Select {row.address}, {USES[row.use].label}
              </span>
            </Checkbox>
          </div>
        </div>
      </div>
    </li>
  );
});

function Score({ row }: { row: RankedRow }) {
  return (
    <p className="w-16 shrink-0 text-right">
      <span className="sr-only">Opportunity score </span>
      <span className="figure text-title font-medium">{format.score(row.opportunity)}</span>
      <ScoreBar row={row} className="mt-0.5 bg-rule-soft text-left" />
    </p>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-micro text-ink-3">{label}</dt>
      <dd className="figure truncate text-caption">{children}</dd>
    </div>
  );
}
