"use client";

import { SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import type { KeyboardEvent, Ref } from "react";
import { Button } from "@/components/ui/button";
import { SearchInput, Select, type SelectOption } from "@/components/ui/inputs";
import type { SortState } from "@/components/ui/table";
import { cn } from "@/lib/cn";
import { TEST_RESULT_LABEL, TRADE_LABEL } from "@/lib/labels";
import { countProspectFilters, type ProspectFilters, type ProspectOrder } from "@/lib/prospects";
import {
  TEST_CALL_RESULTS,
  TRADES,
  type ProspectStage,
  type TestCallResult,
  type Trade,
} from "@/lib/types";
import { Key, StageButtons } from "./stage-buttons";

/** Stands for "no filter" in a list, where an empty value would read as nothing picked. */
const ALL = "all";

const TRADE_OPTIONS: readonly SelectOption<Trade | typeof ALL>[] = [
  { value: ALL, label: "All trades" },
  ...TRADES.map((trade) => ({ value: trade, label: TRADE_LABEL[trade] })),
];

const RESULT_OPTIONS: readonly SelectOption<TestCallResult | typeof ALL>[] = [
  { value: ALL, label: "Any result" },
  ...TEST_CALL_RESULTS.map((result) => ({ value: result, label: TEST_RESULT_LABEL[result] })),
];

const ORDER_OPTIONS: readonly SelectOption<ProspectOrder>[] = [
  { value: "score", label: "Best score" },
  { value: "reviews", label: "Most reviews" },
  { value: "last_call", label: "Latest call" },
];

export interface ProspectFilterBarProps {
  filters: ProspectFilters;
  onChange: (change: Partial<ProspectFilters>) => void;
  stageCounts: Record<ProspectStage, number>;
  sort: SortState<ProspectOrder>;
  onSort: (sort: SortState<ProspectOrder>) => void;
  searchRef?: Ref<HTMLInputElement>;
  onSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

/** Search and filters. On a phone everything but the search folds away behind one button. */
export function ProspectFilterBar({
  filters,
  onChange,
  stageCounts,
  sort,
  onSort,
  searchRef,
  onSearchKeyDown,
}: ProspectFilterBarProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const folded = countProspectFilters({ ...filters, query: "" });

  return (
    <div className="flex flex-wrap gap-x-2 gap-y-2.5 border-b border-line px-4 py-3">
      <SearchInput
        ref={searchRef}
        label="Search shops, areas and notes"
        value={filters.query}
        onChange={(query) => onChange({ query })}
        onKeyDown={onSearchKeyDown}
        className="w-full md:w-auto md:min-w-56 md:flex-1"
      />
      <div className="flex w-full gap-2 md:hidden">
        <Button
          icon={SlidersHorizontal}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="flex-1"
        >
          {folded > 0 ? `Filters (${folded})` : "Filters"}
        </Button>
        {/* The headings that sort the table have no room on a phone. */}
        <Select
          aria-label="Sort by"
          value={sort.column}
          options={ORDER_OPTIONS}
          onChange={(column) => onSort({ column, direction: "desc" })}
          className="flex-1"
        />
      </div>
      <div
        id={id}
        className={cn(
          "w-full flex-wrap gap-x-2 gap-y-2.5 md:contents",
          open ? "flex" : "hidden md:contents",
        )}
      >
        <div className="flex w-full gap-2 md:w-auto">
          <Select
            aria-label="Trade"
            value={filters.trade ?? ALL}
            options={TRADE_OPTIONS}
            onChange={(trade) => onChange({ trade: trade === ALL ? null : trade })}
            className="flex-1 md:w-37 md:flex-none"
          />
          <Select
            aria-label="Test call result"
            value={filters.result ?? ALL}
            options={RESULT_OPTIONS}
            onChange={(result) => onChange({ result: result === ALL ? null : result })}
            className="flex-1 md:w-37 md:flex-none"
          />
        </div>
        <StageButtons
          label="Stage"
          value={filters.stage}
          counts={stageCounts}
          onChange={(stage) => onChange({ stage: stage === filters.stage ? null : stage })}
          className="w-full md:mr-auto md:flex md:w-auto"
        />
        <div className="flex gap-1.5 max-md:w-full max-md:*:flex-1 max-md:*:justify-center">
          <Key
            pressed={filters.advertises247}
            onPress={() => onChange({ advertises247: !filters.advertises247 })}
          >
            Advertises 24/7
          </Key>
          <Key
            pressed={filters.noWebsite}
            onPress={() => onChange({ noWebsite: !filters.noWebsite })}
          >
            No website
          </Key>
        </div>
      </div>
    </div>
  );
}
