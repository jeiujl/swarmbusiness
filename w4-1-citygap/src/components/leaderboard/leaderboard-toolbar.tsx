"use client";

import { Download } from "lucide-react";
import { Button, cn, Segmented } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import {
  activeFilters,
  type LeaderboardScope,
  type RankedRow,
} from "@/lib/report/leaderboard-view";
import { exportNeighborhoodGaps, exportRows } from "./export-actions";
import { useLeaderboardStore } from "./leaderboard-store";
import { countRows } from "./row-parts";
import { SortControl } from "./sort-control";
import type { LeaderboardData } from "./use-leaderboard";

const SCOPES: { value: LeaderboardScope; label: string }[] = [
  { value: "best", label: "Best for each storefront" },
  { value: "pairs", label: "Every pair" },
];

/** What the rows are, how many are left, and the way to take them along. */
export function LeaderboardToolbar({
  model,
  data,
  picked,
  onClearPicked,
}: {
  model: CityModel;
  data: LeaderboardData;
  /** Rows chosen by hand, in the order of the list. */
  picked: RankedRow[];
  onClearPicked: () => void;
}) {
  const scope = useLeaderboardStore((state) => state.scope);
  const setScope = useLeaderboardStore((state) => state.setScope);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-2.5 md:gap-x-4 xl:px-6 print:hidden">
      <Segmented
        label="Rows"
        size="sm"
        value={scope}
        options={SCOPES}
        onChange={setScope}
        className="max-md:w-full"
      />
      <RowCount data={data} scope={scope} />
      <SortControl className="max-md:grow md:ml-auto xl:hidden" />
      {picked.length > 0 ? (
        <div className="flex items-center gap-2 max-xl:w-full max-xl:flex-row-reverse max-xl:justify-end xl:ml-auto">
          <Button variant="quiet" size="sm" onClick={onClearPicked}>
            Clear selection
          </Button>
          <Button size="sm" onClick={() => exportRows(model, picked)}>
            <Download size={14} aria-hidden="true" />
            Export {format.integer(picked.length)} selected as CSV
          </Button>
        </div>
      ) : (
        <div className="flex items-center gap-2 xl:ml-auto">
          <Button
            variant="quiet"
            size="sm"
            className="max-xl:hidden"
            onClick={() => exportNeighborhoodGaps(model)}
          >
            Export neighborhood gaps
          </Button>
          <Button
            size="sm"
            disabled={data.shown.length === 0}
            onClick={() => exportRows(model, data.shown)}
            className="max-md:size-9 max-md:pointer-coarse:size-11"
          >
            <Download size={14} aria-hidden="true" className="shrink-0" />
            <span className="max-md:sr-only">Export CSV</span>
          </Button>
        </div>
      )}
    </div>
  );
}

function RowCount({ data, scope }: { data: LeaderboardData; scope: LeaderboardScope }) {
  const clearFilters = useLeaderboardStore((state) => state.clearFilters);
  const { ranked, shown, filters } = data;
  const filtered = activeFilters(filters).length > 0;
  return (
    <div className={cn("flex items-center gap-1.5", filtered && "max-md:w-full")}>
      <p role="status">
        {filtered
          ? `${format.integer(shown.length)} of ${countRows(ranked.length, scope)}`
          : countRows(ranked.length, scope)}
      </p>
      {filtered ? (
        <Button variant="quiet" size="sm" onClick={clearFilters}>
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
