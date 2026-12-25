"use client";

import clsx from "clsx";
import { ArrowUpDown } from "lucide-react";
import { useMemo } from "react";
import { FilterButton, FilterToggle, type FilterOption } from "@/components/filters/filter-button";
import { Button, Menu, SearchInput, Segmented } from "@/components/ui";
import { TIER_LABEL, TIERS } from "@/data/categories";
import { BRANCHES, PEOPLE } from "@/data/company";
import {
  isNarrowed,
  LEDGER_DEFAULTS,
  ledgerCounts,
  NO_ACCOUNT,
  type LedgerFilters,
  type LedgerKey,
} from "@/lib/export/ledger";
import { PERIODS } from "@/lib/export/period";
import { count } from "@/lib/format";
import { QUOTE_STATUS_LABEL } from "@/lib/quotes";
import type { Quote, QuoteStatus } from "@/lib/types";
import { AccountFilter } from "./account-filter";

export type ChangeLedger = (next: Partial<LedgerFilters>) => void;
type Choice = Omit<FilterOption, "count">;

const STATUSES: Choice[] = [
  { value: "", label: "All" },
  ...(["open", "sent", "won", "lost", "expired"] satisfies QuoteStatus[]).map((status) => ({
    value: status,
    label: QUOTE_STATUS_LABEL[status],
  })),
];

const REPS: Choice[] = [
  { value: "", label: "Everyone" },
  ...PEOPLE.map(({ id, name }) => ({ value: id, label: name })),
];
const BRANCH_CHOICES: Choice[] = [
  { value: "", label: "All branches" },
  ...BRANCHES.map(({ id, city }) => ({ value: id, label: city })),
];
const TIER_CHOICES: Choice[] = [
  { value: "", label: "All tiers" },
  ...TIERS.map((tier) => ({ value: tier, label: TIER_LABEL[tier] })),
];

export const LEDGER_SORTS = [
  { value: "-approved", label: "Newest first" },
  { value: "approved", label: "Oldest first" },
  { value: "until", label: "Runs out soonest" },
  { value: "-total", label: "Highest total" },
  { value: "margin", label: "Lowest margin" },
  { value: "-kept", label: "Most margin kept" },
  { value: "account", label: "Account, A to Z" },
];

/** On a phone a row of controls scrolls sideways instead of piling up. Relative, so hidden words scroll with it. */
const ONE_ROW = "relative max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none]";

const accountsIn = (quotes: Quote[]): Choice[] => {
  const names = new Map(quotes.map(({ customer }) => [customer.id ?? NO_ACCOUNT, customer.name]));
  return [
    { value: "", label: "All accounts" },
    ...[...names].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)),
  ];
};

export function QuotesToolbar({
  quotes,
  filters,
  now,
  change,
}: {
  quotes: Quote[];
  filters: LedgerFilters;
  now: Date;
  change: ChangeLedger;
}) {
  const accounts = useMemo(() => accountsIn(quotes), [quotes]);
  const counts = useMemo(() => {
    const of = (key: LedgerKey, choices: readonly Choice[]) =>
      ledgerCounts(quotes, filters, key, choices.map((choice) => choice.value), now);
    const yes: Choice[] = [{ value: "yes", label: "Yes" }];
    return {
      status: of("status", STATUSES),
      account: of("account", accounts),
      rep: of("rep", REPS),
      branch: of("branch", BRANCH_CHOICES),
      tier: of("tier", TIER_CHOICES),
      period: of("period", PERIODS),
      rush: of("rush", yes),
      kept: of("kept", yes),
      exceptions: of("exceptions", yes),
      erp: of("erp", [{ value: "none", label: "None" }]),
    };
  }, [quotes, filters, now, accounts]);

  const pick = (key: "rep" | "branch" | "tier" | "period", label: string, choices: readonly Choice[]) => (
    <FilterButton
      label={label}
      options={choices.map((choice) => ({ ...choice, count: counts[key][choice.value] }))}
      value={filters[key]}
      onChange={(value) => change({ [key]: value })}
    />
  );
  const toggle = (key: "rush" | "kept" | "exceptions" | "erp", label: string, on = "yes") => (
    <FilterToggle
      label={label}
      count={counts[key][on]}
      on={filters[key] !== ""}
      onChange={(next) => change({ [key]: next ? on : "" })}
    />
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-x-5 gap-y-3 max-sm:flex-col max-sm:items-stretch">
        <div className={ONE_ROW}>
          <Segmented
            label="Status"
            value={filters.status}
            onChange={(status) => change({ status, erp: "" })}
            options={STATUSES.map(({ value, label }) => ({
              value,
              label: (
                <>
                  {label}
                  <span className="font-normal text-ink-3">{count(counts.status[value])}</span>
                </>
              ),
            }))}
          />
        </div>
        <SearchInput
          label="Search quotes, jobs, parts"
          value={filters.q}
          onChange={(event) => change({ q: event.target.value })}
          className="min-w-0 flex-1 sm:max-w-80"
        />
      </div>
      <div className={clsx(ONE_ROW, "flex items-center gap-1.5 sm:flex-wrap")}>
        {pick("period", "Period", PERIODS)}
        <AccountFilter
          accounts={accounts.map(({ value, label }) => ({ value, label, quotes: counts.account[value] }))}
          value={filters.account}
          onChange={(account) => change({ account })}
        />
        {pick("rep", "Rep", REPS)}
        {pick("branch", "Branch", BRANCH_CHOICES)}
        {pick("tier", "Tier", TIER_CHOICES)}
        {toggle("rush", "Rush")}
        {toggle("kept", "Margin kept")}
        {toggle("exceptions", "Exceptions")}
        {filters.status === "won" || filters.erp ? toggle("erp", "No ERP file", "none") : null}
        {isNarrowed(filters) ? (
          <Button
            variant="quiet"
            size="sm"
            onClick={() => change({ ...LEDGER_DEFAULTS, status: filters.status, sort: filters.sort })}
          >
            Clear filters
          </Button>
        ) : null}
        <Menu
          label="Sort"
          variant="quiet"
          size="sm"
          className="ml-auto"
          items={LEDGER_SORTS.map(({ value, label }) => ({
            label,
            checked: filters.sort === value,
            onSelect: () => change({ sort: value }),
          }))}
        >
          <ArrowUpDown aria-hidden="true" className="size-3.5" />
          {LEDGER_SORTS.find((sort) => sort.value === filters.sort)?.label ?? "Sorted by column"}
        </Menu>
      </div>
    </div>
  );
}
