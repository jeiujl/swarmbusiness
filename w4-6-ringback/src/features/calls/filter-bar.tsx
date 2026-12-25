"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SearchInput, Select } from "@/components/ui/inputs";
import { Checkbox } from "@/components/ui/toggles";
import { countFilters, type CallFilters } from "@/lib/call-filters";
import { filterWords, type CallOrder, type FilterGroup } from "@/lib/call-log";
import type { DateRange, DayKey } from "@/lib/types";
import { FilterMenu } from "./filter-menu";
import { FilterSheet } from "./filter-sheet";
import { FilterWords } from "./filter-words";
import { orderOptions, orderFrom, orderKey } from "./orders";
import { PeriodPicker } from "./period-picker";

export interface FilterBarProps {
  filters: CallFilters;
  onQuery: (query: string) => void;
  onChange: (filters: CallFilters) => void;
  groups: readonly FilterGroup[];
  today: DayKey;
  /** The days the log covers. */
  log: DateRange;
  /** Calls left with these filters. */
  matches: number;
  order: CallOrder;
  onOrder: (order: CallOrder) => void;
  /** No table headings to sort by, and no room for the filters: they open in a sheet. */
  compact: boolean;
}

/** Search, filters, and what is being filtered in words. */
export function FilterBar({
  filters,
  onQuery,
  onChange,
  groups,
  today,
  log,
  matches,
  order,
  onOrder,
  compact,
}: FilterBarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  const sheetButton = useRef<HTMLButtonElement>(null);
  const folded = countFilters({ ...filters, query: "" });

  return (
    <div className="flex flex-col gap-3 px-4 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          ref={search}
          label="Search calls"
          placeholder="Name, area, job or number"
          value={filters.query}
          onChange={onQuery}
          className="min-w-60 flex-1 basis-60"
        />
        {compact ? (
          <div className="flex flex-1 basis-60 gap-2">
            <Button
              ref={sheetButton}
              icon={SlidersHorizontal}
              aria-haspopup="dialog"
              onClick={() => setSheetOpen(true)}
              className="flex-1"
            >
              {folded > 0 ? `Filters (${folded})` : "Filters"}
            </Button>
            <Select
              aria-label="Sort by"
              value={orderKey(order)}
              options={orderOptions(order)}
              onChange={(key) => onOrder(orderFrom(key))}
              className="flex-1"
            />
          </div>
        ) : (
          <>
            <PeriodPicker
              period={filters.period}
              onChange={(period) => onChange({ ...filters, period })}
              today={today}
              log={log}
            />
            <div className="flex flex-wrap items-center gap-2">
              {groups.map((group) => (
                <FilterMenu key={group.id} group={group} onChange={onChange} />
              ))}
              <Checkbox
                label="After hours only"
                checked={filters.afterHours === true}
                onChange={(on) => onChange({ ...filters, afterHours: on ? true : null })}
                className="ml-2 py-2"
              />
            </div>
          </>
        )}
      </div>
      <FilterWords
        words={filterWords(filters)}
        onChange={onChange}
        // On a phone the search box would bring the keyboard up.
        onEmptied={() => (compact ? sheetButton : search).current?.focus()}
      />
      {compact && (
        <FilterSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          filters={filters}
          onChange={onChange}
          groups={groups}
          today={today}
          log={log}
          matches={matches}
        />
      )}
    </div>
  );
}
