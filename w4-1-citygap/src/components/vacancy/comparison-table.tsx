"use client";

import { useId, type ReactNode } from "react";
import { cn, Figures, UseIcon } from "@/components/ui";
import { USES, VIABILITY_LABELS } from "@/lib/catalog";
import * as format from "@/lib/format";
import type { UseId, UseSimulation } from "@/lib/types";

const COLUMNS: { heading: string[]; cell: (result: UseSimulation) => string[] }[] = [
  { heading: ["Visits", "a day"], cell: ({ footTraffic }) => [format.integer(footTraffic.total)] },
  {
    heading: ["Unmet", "spend", "won"],
    cell: ({ capture }) => [format.money(capture.unmetCaptured)],
  },
  {
    heading: ["Sales", "a year"],
    cell: ({ revenue }) => [`${format.money(revenue.low)} to`, format.money(revenue.high)],
  },
  {
    heading: ["Payback,", "months"],
    cell: ({ economics }) => [format.paybackMonths(economics.paybackMonths)],
  },
  {
    heading: ["Rent", "uplift"],
    cell: ({ uplift }) => [
      uplift.supportableRentPsf > 0 ? format.percentChange(uplift.rentUplift) : "No rent",
    ],
  },
];

/*
 * One line per row from 24.5rem, the panel of a small laptop. Below that a name takes its own line
 * above its figures. In between, the icons make way for the names.
 */
const NAME = "col-span-full @min-[24.5rem]:col-span-1";
const GUTTER = "px-4 @lg:px-5";

/**
 * Every business type side by side, best first. Each row is a radio button, so a click or the arrow
 * keys put a type in focus.
 */
export function ComparisonTable({
  uses,
  winner,
  active,
  onSelect,
}: {
  uses: UseSimulation[];
  winner: UseId | null;
  active: UseId;
  onSelect: (use: UseId) => void;
}) {
  const group = useId();
  /* The five core types stay together. An extra joins them only when it wins. */
  const isMain = ({ use }: UseSimulation) => USES[use].core || use === winner;
  const row = (result: UseSimulation) => (
    <Row
      key={result.use}
      result={result}
      group={group}
      isWinner={result.use === winner}
      isActive={result.use === active}
      onSelect={onSelect}
    />
  );
  return (
    <div
      role="table"
      aria-label="Business types compared"
      className="-mx-4 mt-2.5 grid grid-cols-[minmax(0,1fr)_repeat(5,auto)] gap-x-2.5 @lg:-mx-5 @lg:gap-x-5"
    >
      <div
        role="row"
        className={cn(
          "col-span-full grid grid-cols-subgrid items-end border-b border-rule-strong pb-1.5 text-micro text-ink-3",
          GUTTER,
        )}
      >
        <span role="columnheader" className={cn(NAME, "@max-[24.5rem]:sr-only")}>
          Business type
        </span>
        {COLUMNS.map(({ heading }, i) => (
          <span
            key={heading.join(" ")}
            role="columnheader"
            className="text-right"
            style={{ gridColumnStart: i + 2 }}
          >
            <Lines>{heading}</Lines>
          </span>
        ))}
      </div>
      <div role="rowgroup" className="contents">
        {uses.filter(isMain).map(row)}
      </div>
      <div role="rowgroup" className="contents">
        <div role="row" className={cn("col-span-full pt-4 pb-1 text-caption text-ink-3", GUTTER)}>
          <span role="columnheader" aria-colspan={COLUMNS.length + 1}>
            Also tested
          </span>
        </div>
        {uses.filter((result) => !isMain(result)).map(row)}
      </div>
    </div>
  );
}

function Row({
  result,
  group,
  isWinner,
  isActive,
  onSelect,
}: {
  result: UseSimulation;
  group: string;
  isWinner: boolean;
  isActive: boolean;
  onSelect: (use: UseId) => void;
}) {
  const { use, viability, flags } = result;
  const { label } = USES[use];
  const reason = flags.find(({ severity }) => severity === "stop")?.message;
  const standing = isWinner ? `Best fit, ${viability}` : VIABILITY_LABELS[viability];
  return (
    <div
      role="row"
      className={cn(
        "relative col-span-full grid grid-cols-subgrid items-center border-b border-rule-soft py-1.5 transition-colors duration-100",
        "has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink",
        GUTTER,
        isWinner ? "bg-signal-wash" : isActive ? "bg-pressed" : "hover:bg-hover",
        isActive && "before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-ink",
        viability === "weak" || viability === "blocked" ? "text-ink-2" : "text-ink",
      )}
    >
      <span role="rowheader" className={cn(NAME, "flex items-center gap-2")}>
        <input
          type="radio"
          name={group}
          value={use}
          checked={isActive}
          onChange={() => onSelect(use)}
          aria-label={`${label}, ${standing.toLowerCase()}`}
          className="absolute inset-0 z-1 cursor-pointer opacity-0"
        />
        <UseIcon
          use={use}
          size={16}
          className={cn(
            "@min-[24.5rem]:@max-[27rem]:hidden",
            isWinner && "text-signal-ink",
          )}
        />
        <span className="@max-[24.5rem]:flex @max-[24.5rem]:flex-1 @max-[24.5rem]:items-baseline @max-[24.5rem]:justify-between">
          <span className="block text-body font-medium">{label}</span>
          <span
            className={cn(
              "block text-caption",
              isWinner ? "font-medium text-signal-ink" : "text-ink-3",
            )}
          >
            {standing}
          </span>
        </span>
      </span>
      {reason ? (
        /* Takes the room the figures leave it, without widening their columns. */
        <span
          role="cell"
          aria-colspan={COLUMNS.length}
          className="col-span-full w-0 min-w-full text-caption @min-[24.5rem]:col-start-2 @min-[24.5rem]:pl-2"
        >
          {reason}
        </span>
      ) : (
        COLUMNS.map(({ heading, cell }, i) => (
          <span
            key={heading.join(" ")}
            role="cell"
            className="text-right text-caption"
            style={{ gridColumnStart: i + 2 }}
          >
            <Lines>{cell(result)}</Lines>
          </span>
        ))
      )}
    </div>
  );
}

/** Each piece on its own line. The space keeps them apart when they are read out. */
function Lines({ children }: { children: string[] }): ReactNode {
  return children.map((line) => (
    <span key={line} className="block">
      <Figures>{line}</Figures>{" "}
    </span>
  ));
}
