"use client";

import { Download } from "lucide-react";
import { Button, Segmented } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import {
  activeFilters,
  type LeaderboardScope,
  type RankedRow,
} from "@/lib/report/leaderboard-view";
import { exportNeighborhoodGaps, exportRows } from "./export-actions";
import { SortControl } from "./filter-panel";
import { useLeaderboardStore } from "./leaderboard-store";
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
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-2.5 xl:px-6 print:hidden">
      <Segmented
        label="Rows"
        size="sm"
        value={scope}
        options={SCOPES}
        onChange={setScope}
        className="max-md:w-full"
      />
      <RowCount data={data} scope={scope} />
      <SortControl className="ml-auto xl:hidden" />
      <div className="flex flex-wrap items-center gap-2 max-xl:w-full max-xl:flex-row-reverse max-xl:justify-end xl:ml-auto">
        {picked.length > 0 ? (
          <Button variant="quiet" size="sm" onClick={onClearPicked}>
            Clear selection
          </Button>
        ) : (
          <Button variant="quiet" size="sm" onClick={() => exportNeighborhoodGaps(model)}>
            Export neighborhood gaps
          </Button>
        )}
        <Button
          size="sm"
          disabled={data.shown.length === 0 && picked.length === 0}
          onClick={() => exportRows(model, picked.length > 0 ? picked : data.shown)}
        >
          <Download size={14} aria-hidden="true" />
          {picked.length > 0
            ? `Export ${format.integer(picked.length)} selected as CSV`
            : "Export CSV"}
        </Button>
      </div>
    </div>
  );
}

function RowCount({ data, scope }: { data: LeaderboardData; scope: LeaderboardScope }) {
  const clearFilters = useLeaderboardStore((state) => state.clearFilters);
  const { ranked, shown, filters } = data;
  const filtered = activeFilters(filters).length > 0;
  const noun = scope === "best" ? "storefront" : "pair";
  return (
    <div className="flex items-center gap-1.5">
      <p role="status">
        {filtered
          ? `${format.integer(shown.length)} of ${format.plural(ranked.length, noun)}`
          : format.plural(ranked.length, noun)}
      </p>
      {filtered ? (
        <Button variant="quiet" size="sm" onClick={clearFilters}>
          Clear filters
        </Button>
      ) : null}
    </div>
  );
}
