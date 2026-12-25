"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { memo, useRef, type ReactNode } from "react";
import { cn, UseIcon } from "@/components/ui";
import { USES } from "@/lib/catalog";
import * as format from "@/lib/format";
import type { LeaderboardScope, LeaderboardSort, RankedRow } from "@/lib/report/leaderboard-view";
import { COLUMNS, type Column } from "./columns";
import { useLeaderboardStore } from "./leaderboard-store";
import {
  BriefLink,
  fitLabel,
  PickBox,
  rentUplift,
  rowKey,
  SaveButton,
  ScoreBar,
  spaceFacts,
  StorefrontLink,
} from "./row-parts";
import { useRowWindow } from "./use-row-window";

/**
 * One per column. The storefront takes what the others leave, because its facts are the longest.
 * Very wide screens share the room out, so the eye does not have to cross a gap to follow a row.
 */
const WIDTHS = [
  "w-12 print:hidden",
  "w-14 min-[88rem]:w-15",
  "",
  "w-35.5 min-[88rem]:w-45 min-[108rem]:w-[12%] print:w-44",
  "w-43 min-[88rem]:w-44 min-[108rem]:w-[13%]",
  "w-22 min-[88rem]:w-32 min-[108rem]:w-[12%]",
  "w-34 min-[88rem]:w-38 min-[108rem]:w-[10%]",
  "w-24 min-[88rem]:w-26 min-[108rem]:w-[8%]",
  "w-16 min-[88rem]:w-20 min-[108rem]:w-[6%]",
  "w-19 min-[88rem]:w-21 min-[108rem]:w-[6%]",
  "w-17 min-[88rem]:w-20 min-[108rem]:w-[6%]",
  "w-22 min-[88rem]:w-24 min-[108rem]:w-[6%] print:hidden",
];

const PADDING = "px-1.5 min-[88rem]:px-2";
/** The controls at both ends line up with the page margin. Paper has no use for them. */
const FIRST = "pl-6 pr-1.5 print:hidden";
const LAST = "pl-1.5 pr-6 print:hidden";

export function LeaderboardTable({
  rows,
  scope,
  picked,
  onPick,
  complete,
}: {
  rows: RankedRow[];
  scope: LeaderboardScope;
  picked: ReadonlySet<string>;
  onPick: (row: RankedRow, picked: boolean) => void;
  /** Draws every row, for paper. Otherwise only those near the screen. */
  complete: boolean;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  const { rowHeight, ...near } = useRowWindow(body, rows.length);
  const { first, end } = complete ? { first: 0, end: rows.length } : near;
  const sort = useLeaderboardStore((state) => state.sort);
  return (
    <table
      aria-label="Opportunity leaderboard"
      aria-rowcount={rows.length + 1}
      className="w-full table-fixed border-separate border-spacing-0 print:min-w-[75rem]"
    >
      <colgroup>
        {WIDTHS.map((width, i) => (
          <col key={i} className={width} />
        ))}
      </colgroup>
      <thead>
        <tr aria-rowindex={1}>
          <HeadCell className={FIRST}>
            <span className="sr-only">Select for export</span>
          </HeadCell>
          {COLUMNS.map((column) => (
            <SortHeader key={column.key} column={column} sort={sort} fixed={complete} />
          ))}
          <HeadCell className={LAST}>
            <span className="sr-only">Save or open the brief</span>
          </HeadCell>
        </tr>
      </thead>
      <tbody ref={body}>
        <Gap rows={first} rowHeight={rowHeight} />
        {rows.slice(first, end).map((row, i) => {
          const key = rowKey(row);
          return (
            <Row
              key={key}
              row={row}
              position={first + i + 2}
              scope={scope}
              picked={picked.has(key)}
              onPick={onPick}
            />
          );
        })}
        <Gap rows={rows.length - end} rowHeight={rowHeight} />
      </tbody>
    </table>
  );
}

/** Stands in for the rows that are not drawn. */
function Gap({ rows, rowHeight }: { rows: number; rowHeight: number }) {
  if (rows <= 0) return null;
  return (
    <tr aria-hidden="true">
      <td colSpan={WIDTHS.length} className="p-0" style={{ height: rows * rowHeight }} />
    </tr>
  );
}

function HeadCell({
  className,
  children,
  ...props
}: {
  className: string;
  children: ReactNode;
  "aria-sort"?: "ascending" | "descending";
}) {
  return (
    <th
      scope="col"
      className={cn(
        "sticky top-12 z-10 border-b border-ink bg-paper pt-2 pb-1.5 align-bottom text-caption font-medium text-ink-2 print:static print:bg-transparent",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

function SortHeader({
  column,
  sort,
  fixed,
}: {
  column: Column;
  sort: LeaderboardSort;
  /** Plain text for paper. Browsers leave buttons out of the headings they repeat on every page. */
  fixed: boolean;
}) {
  const sortBy = useLeaderboardStore((state) => state.sortBy);
  const sorted = sort.key === column.key;
  const Arrow = sort.descending ? ArrowDown : ArrowUp;
  const arrow = sorted ? <Arrow size={13} aria-hidden="true" className="mb-0.5 shrink-0" /> : null;
  const className = cn(
    "flex min-h-6 w-full items-end gap-1 text-balance hover:text-ink",
    column.numeric ? "justify-end text-right" : "text-left",
    sorted && "text-ink",
  );
  const content = (
    <>
      {/* Beside figures the arrow goes first, so the heading keeps their right edge. */}
      {column.numeric ? arrow : null}
      {column.heading}
      {column.numeric ? null : arrow}
    </>
  );
  return (
    <HeadCell
      aria-sort={sorted ? (sort.descending ? "descending" : "ascending") : undefined}
      className={PADDING}
    >
      {fixed ? (
        <span className={className}>{content}</span>
      ) : (
        <button
          type="button"
          title={column.hint}
          onClick={() => sortBy(column.key)}
          className={className}
        >
          {content}
        </button>
      )}
    </HeadCell>
  );
}

const Row = memo(function Row({
  row,
  position,
  scope,
  picked,
  onPick,
}: {
  row: RankedRow;
  /** Row number in the whole table, the heading included. */
  position: number;
  scope: LeaderboardScope;
  picked: boolean;
  onPick: (row: RankedRow, picked: boolean) => void;
}) {
  const recommended = row.viability === "strong" || row.viability === "workable";
  return (
    <tr
      data-row=""
      aria-rowindex={position}
      className={cn(
        "h-12 break-inside-avoid print:h-10 transition-colors duration-100 hover:bg-hover",
        picked && "bg-pressed",
      )}
    >
      <Cell className={FIRST}>
        <PickBox row={row} picked={picked} onPick={onPick} />
      </Cell>
      <Figure className="text-ink-2">{format.integer(row.place)}</Figure>
      <th
        scope="row"
        className={cn(
          "relative border-b border-rule text-left font-normal hover:bg-hover",
          PADDING,
        )}
      >
        <StorefrontLink
          row={row}
          className="block truncate font-medium after:absolute after:inset-0"
        />
        <span className="block truncate text-micro text-ink-3 min-[88rem]:text-caption">
          {spaceFacts(row)}, vacant {format.days(row.daysVacant)}
        </span>
      </th>
      <Cell>
        {/* Two lines high: a name that needs both takes the place of its district. */}
        <span title={row.neighborhoodName} className="block max-h-10 overflow-hidden">
          <span className="line-clamp-2">{row.neighborhoodName}</span>
          <span className="block truncate text-caption text-ink-3">{row.district}</span>
        </span>
      </Cell>
      <Cell>
        <span className={cn("flex items-center gap-2.5", !recommended && "text-ink-2")}>
          <UseIcon use={row.use} size={18} />
          <span className="min-w-0">
            <span className="block truncate">{USES[row.use].label}</span>
            <span className="block truncate text-caption text-ink-3">{fitLabel(row, scope)}</span>
          </span>
        </span>
      </Cell>
      <Cell>
        <span className="flex items-center gap-2">
          <span className="figure w-5 text-right font-medium">{format.score(row.opportunity)}</span>
          <ScoreBar row={row} className="flex-1" />
        </span>
      </Cell>
      <Figure>{format.moneyRange(row.revenueLow, row.revenueHigh)}</Figure>
      <Figure>{format.money(row.unmetCaptured)}</Figure>
      <Figure>{format.paybackMonths(row.paybackMonths)}</Figure>
      <Figure>{format.percent(row.rentRatio, 1)}</Figure>
      <Figure>{rentUplift(row)}</Figure>
      <Cell className={LAST}>
        <span className="flex justify-end gap-0.5">
          <SaveButton row={row} />
          <BriefLink row={row} />
        </span>
      </Cell>
    </tr>
  );
});

function Cell({ className = PADDING, children }: { className?: string; children: ReactNode }) {
  return <td className={cn("border-b border-rule", className)}>{children}</td>;
}

function Figure({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <Cell className={cn("figure text-right whitespace-nowrap", PADDING, className)}>
      {children}
    </Cell>
  );
}
