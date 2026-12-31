"use client";

import clsx from "clsx";
import { ArrowUpDown } from "lucide-react";
import { useMemo } from "react";
import { FilterButton, FilterToggle, type FilterOption } from "@/components/filters/filter-button";
import { Button, Menu, SearchInput, Segmented } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { count } from "@/lib/format";
import type { InboxRow } from "@/lib/inbox";
import {
  cleared,
  countBy,
  isNarrowed,
  type FilterContext,
  type FilterKey,
  type InboxFilters,
} from "@/lib/inbox-filters";
import { CHANNEL_LABEL } from "@/lib/labels";
import { ViewsButton } from "./views-button";

export type Change = (next: Partial<InboxFilters>) => void;

const STATES: Omit<FilterOption, "count">[] = [
  { value: "todo", label: "To do" },
  { value: "waiting", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "aside", label: "Set aside" },
  { value: "all", label: "All" },
];

const NEED: Omit<FilterOption, "count">[] = [
  { value: "", label: "Any time" },
  { value: "now", label: "Today, overdue or ASAP" },
  { value: "7", label: "Within 7 days" },
  { value: "none", label: "No date given" },
];

const NEXT_STEP: Omit<FilterOption, "count">[] = [
  { value: "", label: "Any" },
  { value: "answer", label: "Answer to a quote" },
  { value: "ready", label: "Approve it" },
  { value: "partial", label: "Source or ask" },
  { value: "fixes", label: "Accept fixes" },
  { value: "look", label: "Check lines" },
  { value: "account", label: "Look at the account" },
  { value: "empty", label: "Nothing to quote" },
];

const CHANNELS: Omit<FilterOption, "count">[] = [
  { value: "", label: "Any" },
  { value: "email", label: CHANNEL_LABEL.email },
  { value: "pdf", label: CHANNEL_LABEL.pdf },
  { value: "text", label: CHANNEL_LABEL.text },
];

const VALUES: Omit<FilterOption, "count">[] = [
  { value: "", label: "Any" },
  { value: "250", label: "Over $250" },
  { value: "1000", label: "Over $1,000" },
  { value: "5000", label: "Over $5,000" },
];

export const SORTS = [
  { value: "next", label: "Next to do" },
  { value: "-received", label: "Newest first" },
  { value: "received", label: "Oldest first" },
  { value: "need", label: "Needed soonest" },
  { value: "-value", label: "Highest value" },
  { value: "value", label: "Lowest value" },
  { value: "account", label: "Account, A to Z" },
];

const REPS = PEOPLE.filter((person) => person.role === "rep");

const ownersFor = ({ me }: FilterContext): Omit<FilterOption, "count">[] => [
  ...(me.role === "manager"
    ? [{ value: "", label: "Everyone" }]
    : [
        { value: "", label: "Mine" },
        { value: "all", label: "Everyone" },
      ]),
  ...REPS.filter((person) => person.id !== me.id).map(({ id, name }) => ({ value: id, label: name })),
];

/** On a phone a row of controls scrolls sideways instead of piling up. The room above and below is for focus rings. */
const ONE_ROW = "max-sm:-mx-5 max-sm:-my-1 max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1 max-sm:[scrollbar-width:none]";

export function Toolbar({
  rows,
  filters,
  ctx,
  change,
}: {
  rows: InboxRow[];
  filters: InboxFilters;
  ctx: FilterContext;
  change: Change;
}) {
  const owners = useMemo(() => ownersFor(ctx), [ctx]);
  const counts = useMemo(() => {
    const of = (key: FilterKey, options: Omit<FilterOption, "count">[]) =>
      countBy(rows, filters, key, options.map((option) => option.value), ctx);
    return {
      state: of("state", STATES),
      owner: of("owner", owners),
      need: of("need", NEED),
      needs: of("needs", NEXT_STEP),
      channel: of("channel", CHANNELS),
      value: of("value", VALUES),
      rush: countBy(rows, filters, "rush", ["yes"], ctx),
    };
  }, [rows, filters, ctx, owners]);

  const filter = (key: Exclude<FilterKey, "state" | "rush">, label: string, options: Omit<FilterOption, "count">[]) => (
    <FilterButton
      label={label}
      options={options.map((option) => ({ ...option, count: counts[key][option.value] }))}
      value={filters[key]}
      onChange={(value) => change({ [key]: value })}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-x-5 gap-y-3 max-sm:flex-col max-sm:items-stretch">
        <div className={ONE_ROW}>
          <Segmented
            label="State"
            value={filters.state}
            // The next step only means something for what is still to do.
            onChange={(state) => change(state === "todo" ? { state } : { state, needs: "" })}
            options={STATES.map(({ value, label }) => ({
              value,
              label: (
                <>
                  {label}
                  <span className="font-normal text-ink-3">{count(counts.state[value])}</span>
                </>
              ),
            }))}
          />
        </div>
        <SearchInput
          label="Search words, accounts, parts"
          placeholder="Words, accounts, parts"
          value={filters.q}
          onChange={(event) => change({ q: event.target.value })}
          className="min-w-0 flex-1 sm:max-w-80"
        />
      </div>
      <div className={clsx(ONE_ROW, "flex items-center gap-1.5 sm:flex-wrap")}>
        {filter("owner", "Owner", owners)}
        {filter("need", "Needed", NEED)}
        <FilterToggle
          label="Rush"
          count={counts.rush.yes}
          on={filters.rush === "yes"}
          onChange={(on) => change({ rush: on ? "yes" : "" })}
        />
        {filters.state === "todo" ? filter("needs", "Next step", NEXT_STEP) : null}
        {filter("channel", "Came as", CHANNELS)}
        {filter("value", "Value", VALUES)}
        {isNarrowed(filters) ? (
          <Button variant="quiet" size="sm" onClick={() => change(cleared(filters))}>
            Clear filters
          </Button>
        ) : null}
        <span className="ml-auto flex shrink-0 items-center">
          <Menu
            label="Sort"
            variant="quiet"
            size="sm"
            items={SORTS.map(({ value, label }) => ({
              label,
              checked: filters.sort === value,
              onSelect: () => change({ sort: value }),
            }))}
          >
            <ArrowUpDown aria-hidden="true" className="size-3.5" />
            {SORTS.find((sort) => sort.value === filters.sort)?.label ?? "Sorted by column"}
          </Menu>
          <ViewsButton rows={rows} filters={filters} ctx={ctx} change={change} />
        </span>
      </div>
    </div>
  );
}
