"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Checkbox, cn } from "@/components/ui";
import * as format from "@/lib/format";
import { activeFilters } from "@/lib/report/leaderboard-view";
import { chosenOption, optionsOf, type OptionGroup } from "./filter-options";
import { useLeaderboardStore } from "./leaderboard-store";
import type { LeaderboardData } from "./use-leaderboard";

/** Every filter in one ruled line, like the title block of a drawing. Stays in view while scrolling. */
export function FilterStrip({ data }: { data: LeaderboardData }) {
  const { selects, filters, shortlist } = data;
  const setFilters = useLeaderboardStore((state) => state.setFilters);
  const active = activeFilters(filters);
  const searchId = useId();
  return (
    <search
      aria-label="Filters"
      className="sticky top-0 z-20 grid h-12 grid-cols-[minmax(0,1.5fr)_minmax(0,1.35fr)_minmax(0,1.4fr)_repeat(5,minmax(0,1.05fr))_auto] border-y border-rule-strong bg-paper pl-2 xl:pl-3 print:hidden [&_::-webkit-search-cancel-button]:grayscale"
    >
      <Cell label="Search" htmlFor={searchId} active={active.includes("query")}>
        <input
          id={searchId}
          type="search"
          value={filters.query}
          placeholder="Street or neighborhood"
          autoComplete="off"
          onChange={(event) => setFilters({ query: event.target.value })}
          className={cn(CONTROL, "pr-2 placeholder:text-ink-3")}
        />
      </Cell>
      {selects.map((filter) => (
        <SelectCell key={filter.id} label={filter.label} active={active.includes(filter.id)}>
          {(id, className) => (
            <select
              id={id}
              value={chosenOption(filter, filters)?.value}
              onChange={(event) => {
                const chosen = optionsOf(filter).find(({ value }) => value === event.target.value);
                if (chosen) setFilters(chosen.set);
              }}
              className={className}
            >
              <FilterOptions groups={filter.groups} />
            </select>
          )}
        </SelectCell>
      ))}
      <Cell label="Shortlist" active={active.includes("shortlist")}>
        <Checkbox
          checked={filters.shortlistOnly}
          onChange={(shortlistOnly) => setFilters({ shortlistOnly })}
          className="h-full pt-4 pr-6 pl-3 whitespace-nowrap"
        >
          Saved only
          <span className="figure text-caption text-ink-3">{format.integer(shortlist.size)}</span>
        </Checkbox>
      </Cell>
    </search>
  );
}

const CONTROL =
  "absolute inset-0 size-full appearance-none truncate bg-transparent pt-4 pl-3 text-body text-ink focus-visible:-outline-offset-2";

function SelectCell({
  label,
  active,
  children,
}: {
  label: string;
  active: boolean;
  children: (id: string, className: string) => ReactNode;
}) {
  const id = useId();
  return (
    <Cell label={label} htmlFor={id} active={active}>
      {children(id, cn(CONTROL, "pr-6", active && "font-medium"))}
      <ChevronDown
        size={13}
        aria-hidden="true"
        className="pointer-events-none absolute right-2 bottom-2 text-ink-3"
      />
    </Cell>
  );
}

/** The name of a filter above its control. The whole cell is the control. */
function Cell({
  label,
  htmlFor,
  active,
  children,
}: {
  label: string;
  htmlFor?: string;
  active: boolean;
  children: ReactNode;
}) {
  const Name = htmlFor ? "label" : "span";
  return (
    <div
      className={cn(
        "relative min-w-0 border-l border-rule transition-colors duration-100 first:border-l-0 hover:bg-hover",
        active &&
          "after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-ink",
      )}
    >
      <Name
        htmlFor={htmlFor}
        className="pointer-events-none absolute top-1.5 left-3 text-micro leading-3.5 text-ink-2"
      >
        {label}
      </Name>
      {children}
    </div>
  );
}

export function FilterOptions({ groups }: { groups: OptionGroup[] }) {
  return groups.map(({ label, options }) => {
    const items = options.map((option) => (
      <option key={option.value} value={option.value}>
        {option.label}
      </option>
    ));
    return label ? (
      <optgroup key={label} label={label}>
        {items}
      </optgroup>
    ) : (
      items
    );
  });
}
