"use client";

import clsx from "clsx";
import { useMemo } from "react";
import { FilterButton, FilterToggle, type FilterOption } from "@/components/filters/filter-button";
import { AccountFilter, type AccountChoice } from "@/components/quotes/account-filter";
import { Button } from "@/components/ui";
import { BRANCHES, PEOPLE } from "@/data/company";
import { ledgerCounts, NO_ACCOUNT } from "@/lib/export/ledger";
import { PERIODS } from "@/lib/export/period";
import { ENTRY_KINDS } from "@/lib/export/report-audit";
import type { Report } from "@/lib/export/report-model";
import {
  accountKey,
  ledgerFilters,
  REPORT_DEFAULTS,
  type Records,
  type ReportFilters,
} from "@/lib/export/report-records";

export type ChangeReport = (next: Partial<ReportFilters>) => void;

const PERIOD_CHOICES: FilterOption[] = [
  ...PERIODS.filter(({ value }) => value !== ""),
  { value: "all", label: "Any time" },
];
const REPS: FilterOption[] = [
  { value: "", label: "Everyone" },
  ...PEOPLE.map(({ id, name }) => ({ value: id, label: name })),
];
const BRANCH_CHOICES: FilterOption[] = [
  { value: "", label: "All branches" },
  ...BRANCHES.map(({ id, city }) => ({ value: id, label: city })),
];
const KINDS: FilterOption[] = [
  { value: "", label: "Everything" },
  ...ENTRY_KINDS.map(({ value, label }) => ({ value, label })),
];

/** On a phone a row of controls scrolls sideways instead of piling up. Relative, so hidden words scroll with it. */
const ONE_ROW = "relative max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:[scrollbar-width:none]";

/** Everyone who asked for something or was quoted, by name, with the quotes these choices leave. */
function accountsIn({ quotes, requests }: Records, filters: ReportFilters, now: Date): AccountChoice[] {
  const isReview = filters.report === "account";
  const parties = [...requests.map(({ account }) => account), ...quotes.map(({ customer }) => customer)];
  const names = new Map(parties.map((party) => [accountKey(party), party.name]));
  if (isReview) names.delete(NO_ACCOUNT);
  const others = ledgerFilters(isReview ? { ...filters, branch: "", rep: "" } : filters);
  const counts = ledgerCounts(quotes, others, "account", ["", ...names.keys()], now);
  const choice = (value: string, label: string) => ({ value, label, quotes: counts[value] });
  return [
    choice("", isReview ? "The one quoted most" : "All accounts"),
    ...[...names].map(([value, label]) => choice(value, label)).sort((a, b) => a.label.localeCompare(b.label)),
  ];
}

export function ReportFilterRow({
  report,
  records,
  filters,
  now,
  change,
}: {
  report: Report;
  records: Records;
  filters: ReportFilters;
  now: Date;
  change: ChangeReport;
}) {
  const accounts = useMemo(() => accountsIn(records, filters, now), [records, filters, now]);
  const isReview = report.id === "account";
  const narrowed = [filters.account, ...(isReview ? [] : [filters.branch, filters.rep, filters.kind])].some(Boolean);

  return (
    <div className={clsx(ONE_ROW, "flex items-center gap-1.5 sm:flex-wrap")}>
      <FilterButton
        label="Period"
        options={PERIOD_CHOICES}
        value={filters.period}
        onChange={(period) => change({ period })}
        setting
      />
      {isReview ? null : (
        <>
          <FilterButton
            label="Branch"
            options={BRANCH_CHOICES}
            value={filters.branch}
            onChange={(branch) => change({ branch })}
          />
          <FilterButton label="Rep" options={REPS} value={filters.rep} onChange={(rep) => change({ rep })} />
        </>
      )}
      <AccountFilter
        accounts={accounts}
        value={filters.account}
        onChange={(account) => change({ account })}
        setting={isReview ? (report.subject ?? undefined) : undefined}
      />
      {report.id === "audit" ? (
        <FilterButton label="Entries" options={KINDS} value={filters.kind} onChange={(kind) => change({ kind })} />
      ) : null}
      {isReview ? (
        <FilterToggle
          label="Customer's copy"
          on={report.forCustomer}
          onChange={(on) => change({ copy: on ? "customer" : "" })}
        />
      ) : null}
      {narrowed && !isReview ? (
        <Button
          variant="quiet"
          size="sm"
          onClick={() => change({ ...REPORT_DEFAULTS, report: report.id, period: filters.period })}
        >
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
