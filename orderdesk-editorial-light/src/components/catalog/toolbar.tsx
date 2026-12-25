"use client";

import clsx from "clsx";
import { ArrowUpDown } from "lucide-react";
import { useMemo } from "react";
import { FilterButton, MultiFilterButton, type FilterOption } from "@/components/filters/filter-button";
import { Button, Menu, SearchInput } from "@/components/ui";
import { CATEGORIES, DIVISION_LABEL, TIER_LABEL, TIERS } from "@/data/categories";
import { BRANCHES } from "@/data/company";
import {
  branchName,
  divisionOf,
  isNarrowed,
  listed,
  narrow,
  NOT_NARROWED,
  stockStateOf,
  tallyBy,
  type CatalogFilters,
  type CatalogRow,
  type Lens,
} from "@/lib/catalog";
import { count, plural } from "@/lib/format";
import type { BranchId, Division } from "@/lib/types";

export type Change = (next: Partial<CatalogFilters>) => void;

export const SORTS = [
  { value: "", label: "Category" },
  { value: "part", label: "Part number" },
  { value: "-here", label: "Most on hand" },
  { value: "here", label: "Least on hand" },
  { value: "-price", label: "Highest price" },
  { value: "price", label: "Lowest price" },
  { value: "margin", label: "Lowest margin" },
  { value: "-margin", label: "Highest margin" },
];

/** On a phone a row of controls scrolls sideways instead of piling up. The room above and below is for focus rings. */
const ONE_ROW = "max-sm:-mx-5 max-sm:-my-1 max-sm:overflow-x-auto max-sm:px-5 max-sm:py-1 max-sm:[scrollbar-width:none]";

const stockOptions = (branch: BranchId, tally: Map<string, number>, all: number): FilterOption[] => [
  { value: "", label: "Any", count: all },
  { value: "here", label: `On hand in ${branchName(branch)}`, count: tally.get("here") ?? 0 },
  { value: "elsewhere", label: "Only at another branch", count: tally.get("elsewhere") ?? 0 },
  { value: "out", label: "Out at every branch", count: tally.get("out") ?? 0 },
];

/** Every choice says how many items it would leave with the other filters as they are. */
function useOptions(rows: CatalogRow[], filters: CatalogFilters, { branch }: Lens) {
  return useMemo(() => {
    const [division, category, maker, stock] = (["division", "category", "maker", "stock"] as const).map((key) =>
      narrow(rows, filters, key),
    );
    const [byDivision, byCategory] = [tallyBy(division, divisionOf), tallyBy(category, (row) => row.sku.category)];
    const byMaker = tallyBy(maker, (row) => row.sku.brand);
    for (const chosen of listed(filters.maker)) if (!byMaker.has(chosen)) byMaker.set(chosen, 0);
    return {
      division: [
        { value: "", label: "All", count: division.length },
        ...(Object.keys(DIVISION_LABEL) as Division[]).map((id) => ({
          value: id,
          label: DIVISION_LABEL[id],
          count: byDivision.get(id) ?? 0,
        })),
      ],
      category: CATEGORIES.filter((c) => !filters.division || c.division === filters.division).map(
        (c): FilterOption => ({
          value: c.id,
          label: c.label,
          count: byCategory.get(c.id) ?? 0,
          group: filters.division ? undefined : DIVISION_LABEL[c.division],
        }),
      ),
      maker: [...byMaker]
        .sort(([a, m], [b, n]) => n - m || a.localeCompare(b))
        .map(([brand, count]): FilterOption => ({ value: brand, label: brand, count })),
      stock: stockOptions(branch, tallyBy(stock, stockStateOf), stock.length),
    };
  }, [rows, filters, branch]);
}

export function Toolbar({
  rows,
  shown,
  all,
  filters,
  lens,
  change,
}: {
  /** What the search found, before the filters. */
  rows: CatalogRow[];
  /** How many of them the filters leave, out of how many there are. */
  shown: number;
  all: number;
  filters: CatalogFilters;
  lens: Lens;
  change: Change;
}) {
  const options = useOptions(rows, filters, lens);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <SearchInput
          label="Any part number, words or slang"
          value={filters.q}
          // An answer comes best match first, whatever the list was sorted by before.
          onChange={(event) => change({ q: event.target.value, sort: "" })}
          className="w-full max-w-xl [&>input]:h-10"
        />
        <p role="status" className="text-small text-ink-2">
          {shown === all ? plural(all, "item") : `${count(shown)} of ${plural(all, "item")}`}
        </p>
      </div>
      <div className={clsx(ONE_ROW, "flex items-center gap-1.5 sm:flex-wrap")}>
        <FilterButton
          label="Division"
          options={options.division}
          value={filters.division}
          onChange={(division) => change({ division, category: "" })}
        />
        <MultiFilterButton
          label="Category"
          options={options.category}
          values={listed(filters.category)}
          onChange={(categories) => change({ category: categories.join(",") })}
        />
        <MultiFilterButton
          label="Maker"
          search="Find a maker"
          options={options.maker}
          values={listed(filters.maker)}
          onChange={(makers) => change({ maker: makers.join(",") })}
        />
        <FilterButton label="Stock" options={options.stock} value={filters.stock} onChange={(stock) => change({ stock })} />
        {isNarrowed(filters) ? (
          <Button variant="quiet" size="sm" onClick={() => change(NOT_NARROWED)}>
            Clear filters
          </Button>
        ) : null}
        <span className="ml-auto flex shrink-0 items-center gap-1.5 @max-[60rem]:ml-0">
          <FilterButton
            setting
            label="Prices for"
            options={TIERS.map((tier) => ({ value: tier, label: TIER_LABEL[tier] }))}
            value={lens.tier}
            onChange={(tier) => change({ tier })}
          />
          <FilterButton
            setting
            label="Stock from"
            options={BRANCHES.map(({ id, city }) => ({ value: id, label: city }))}
            value={lens.branch}
            onChange={(branch) => change({ branch })}
          />
          <Menu
            label="Sort"
            variant="quiet"
            size="sm"
            align="end"
            // The column heads do this where there are any.
            className="hidden! @max-[60rem]:inline-flex!"
            items={SORTS.map(({ value, label }) => ({
              label: value === "" && filters.q ? "Best match" : label,
              checked: filters.sort === value,
              onSelect: () => change({ sort: value }),
            }))}
          >
            <ArrowUpDown aria-hidden="true" className="size-3.5" />
            Sort
          </Menu>
        </span>
      </div>
    </div>
  );
}
