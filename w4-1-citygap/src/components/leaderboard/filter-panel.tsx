"use client";

import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { Button, Checkbox, Dialog, Select, TextField } from "@/components/ui";
import * as format from "@/lib/format";
import { activeFilters } from "@/lib/report/leaderboard-view";
import { chosenOption, optionsOf, type SelectFilterId } from "./filter-options";
import { FilterOptions } from "./filter-strip";
import { useLeaderboardStore } from "./leaderboard-store";
import { countRows } from "./row-parts";
import type { LeaderboardData } from "./use-leaderboard";

/** The filters on small screens: search stays in view, the rest opens over the list. */
export function FilterPanel({ data }: { data: LeaderboardData }) {
  const [open, setOpen] = useState(false);
  const setFilters = useLeaderboardStore((state) => state.setFilters);
  const count = activeFilters(data.filters).filter((id) => id !== "query").length;
  return (
    <search
      aria-label="Filters"
      className="sticky top-0 z-20 flex items-center gap-2 border-y border-rule-strong bg-paper px-4 py-2 print:hidden [&_::-webkit-search-cancel-button]:grayscale"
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
            Show {countRows(shown.length, scope)}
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
