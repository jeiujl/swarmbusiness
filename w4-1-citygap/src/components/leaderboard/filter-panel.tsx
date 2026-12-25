"use client";

import { ArrowDownUp, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button, Checkbox, cn, Dialog, IconButton, Select, TextField } from "@/components/ui";
import * as format from "@/lib/format";
import { activeFilters, type LeaderboardScope } from "@/lib/report/leaderboard-view";
import { COLUMNS } from "./columns";
import { chosenOption, optionsOf, type SelectFilterId } from "./filter-options";
import { FilterOptions } from "./filter-strip";
import { useLeaderboardStore } from "./leaderboard-store";
import type { LeaderboardData } from "./use-leaderboard";

/** The filters on small screens: search stays in view, the rest opens over the list. */
export function FilterPanel({ data }: { data: LeaderboardData }) {
  const [open, setOpen] = useState(false);
  const setFilters = useLeaderboardStore((state) => state.setFilters);
  const count = activeFilters(data.filters).filter((id) => id !== "query").length;
  return (
    <search
      aria-label="Filters"
      className="sticky top-0 z-20 flex items-center gap-2 border-y border-rule-strong bg-paper px-4 py-2 print:hidden"
    >
      <TextField
        type="search"
        label="Search"
        hideLabel
        placeholder="Street or neighborhood"
        autoComplete="off"
        value={data.filters.query}
        onChange={(event) => setFilters({ query: event.target.value })}
        className="min-w-0 flex-1"
      />
      <Button onClick={() => setOpen(true)} aria-haspopup="dialog" className="pointer-coarse:h-11">
        <SlidersHorizontal size={15} aria-hidden="true" />
        Filters
        {count > 0 ? <span className="figure">{format.integer(count)}</span> : null}
      </Button>
      <FilterDialog data={data} open={open} onClose={() => setOpen(false)} />
    </search>
  );
}

/** Too long for half the width of a phone. */
const LONG_OPTIONS = new Set<SelectFilterId>(["use", "place", "fit"]);

function FilterDialog({
  data,
  open,
  onClose,
}: {
  data: LeaderboardData;
  open: boolean;
  onClose: () => void;
}) {
  const { selects, filters, shortlist, shown } = data;
  const setFilters = useLeaderboardStore((state) => state.setFilters);
  const clearFilters = useLeaderboardStore((state) => state.clearFilters);
  const scope = useLeaderboardStore((state) => state.scope);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Filters"
      footer={
        <>
          <Button variant="quiet" onClick={clearFilters}>
            Clear filters
          </Button>
          <Button variant="primary" onClick={onClose}>
            Show {countOf(shown.length, scope)}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4">
        {selects.map((filter) => (
          <Select
            key={filter.id}
            label={filter.label}
            className={LONG_OPTIONS.has(filter.id) ? "max-sm:col-span-2" : undefined}
            value={chosenOption(filter, filters)?.value}
            onChange={(event) => {
              const chosen = optionsOf(filter).find(({ value }) => value === event.target.value);
              if (chosen) setFilters(chosen.set);
            }}
          >
            <FilterOptions groups={filter.groups} />
          </Select>
        ))}
        <Checkbox
          checked={filters.shortlistOnly}
          onChange={(shortlistOnly) => setFilters({ shortlistOnly })}
          className="max-sm:col-span-2 sm:self-end"
        >
          Shortlist only
          <span className="figure text-caption text-ink-3">{format.integer(shortlist.size)}</span>
        </Checkbox>
      </div>
    </Dialog>
  );
}

function countOf(count: number, scope: LeaderboardScope): string {
  return format.plural(count, scope === "best" ? "storefront" : "pair");
}

/** Takes the place of the column headings, which a list does not have. */
export function SortControl({ className }: { className?: string }) {
  const sort = useLeaderboardStore((state) => state.sort);
  const sortBy = useLeaderboardStore((state) => state.sortBy);
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Select
        label="Sort by"
        hideLabel
        value={sort.key}
        onChange={(event) => {
          const column = COLUMNS.find(({ key }) => key === event.target.value);
          if (column) sortBy(column.key);
        }}
        className="w-46"
      >
        {COLUMNS.map(({ key, heading }) => (
          <option key={key} value={key}>
            By {heading.toLowerCase()}
          </option>
        ))}
      </Select>
      <IconButton label="Reverse the order" onClick={() => sortBy(sort.key)}>
        <ArrowDownUp size={15} aria-hidden="true" />
      </IconButton>
    </div>
  );
}
