"use client";

import { useMemo } from "react";
import { Button, ButtonLink } from "@/components/ui";
import * as format from "@/lib/format";
import {
  clearFilter,
  FILTER_NAMES,
  waysToLoosen,
  type LeaderboardScope,
} from "@/lib/report/leaderboard-view";
import { useLeaderboardStore } from "./leaderboard-store";
import type { LeaderboardData } from "./use-leaderboard";

/** Says which filter keeps everything out, and switches it off. */
export function EmptyResult({ data, scope }: { data: LeaderboardData; scope: LeaderboardScope }) {
  const setFilters = useLeaderboardStore((state) => state.setFilters);
  const clearFilters = useLeaderboardStore((state) => state.clearFilters);
  const { ranked, filters, shortlist } = data;
  const ways = useMemo(
    () => waysToLoosen(ranked, filters, shortlist),
    [ranked, filters, shortlist],
  );
  const nothingSaved = filters.shortlistOnly && shortlist.size === 0;
  return (
    <section className="flex max-w-xl flex-col items-start gap-4 px-4 py-14 xl:px-6">
      <div>
        <h2 className="text-heading">
          {nothingSaved ? "Your shortlist is empty" : "No storefront matches all of these filters"}
        </h2>
        <p className="mt-1.5 text-body text-ink-2">
          {nothingSaved
            ? "Save a storefront with the bookmark at the end of its row, and it is listed here."
            : ways.length > 0
              ? "Drop one of them to see storefronts again."
              : "No single filter is the reason, so start again without them."}
        </p>
      </div>
      {!nothingSaved && ways.length > 0 ? (
        <ul className="w-full border-t">
          {ways.map(({ filter, count }) => (
            <li key={filter} className="flex items-center justify-between gap-4 border-b py-2">
              <span>
                {FILTER_NAMES[filter]}
                <span className="block text-caption text-ink-3">
                  {format.plural(count, scope === "best" ? "storefront" : "pair")} without it
                </span>
              </span>
              <Button size="sm" onClick={() => setFilters(clearFilter(filters, filter))}>
                Drop this filter
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <Button variant="primary" onClick={clearFilters}>
        Clear filters
      </Button>
    </section>
  );
}

export function NoStorefronts() {
  return (
    <section className="flex max-w-xl flex-col items-start gap-4 px-4 py-14 xl:px-6">
      <div>
        <h2 className="text-heading">This dataset has no vacant storefronts</h2>
        <p className="mt-1.5 text-body text-ink-2">
          Import a table of storefronts and they are ranked here.
        </p>
      </div>
      <ButtonLink href="/data" variant="primary">
        Open the data page
      </ButtonLink>
    </section>
  );
}
