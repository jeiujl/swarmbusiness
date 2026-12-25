"use client";

import { useMemo } from "react";
import type { CityModel } from "@/lib/engine";
import {
  filterRows,
  rankRows,
  sortRows,
  type LeaderboardFilters,
  type RankedRow,
} from "@/lib/report/leaderboard-view";
import { useDataStore, useUiStore } from "@/lib/state";
import { selectFilters, usableFilters, type SelectFilter } from "./filter-options";
import { useLeaderboardStore } from "./leaderboard-store";

export interface LeaderboardData {
  selects: SelectFilter[];
  filters: LeaderboardFilters;
  shortlist: ReadonlySet<string>;
  /** Every row there is, best first. */
  ranked: RankedRow[];
  /** What the filters leave, in the chosen order. */
  shown: RankedRow[];
}

export function useLeaderboard(model: CityModel): LeaderboardData {
  const rows = useDataStore((state) => state.batch.rows);
  const saved = useUiStore((state) => state.shortlist);
  const scope = useLeaderboardStore((state) => state.scope);
  const chosen = useLeaderboardStore((state) => state.filters);
  const sort = useLeaderboardStore((state) => state.sort);

  const selects = useMemo(() => selectFilters(model), [model]);
  const filters = useMemo(() => usableFilters(chosen, selects), [chosen, selects]);
  const shortlist = useMemo(() => new Set(saved), [saved]);
  const ranked = useMemo(() => rankRows(rows, scope), [rows, scope]);
  const shown = useMemo(
    () => sortRows(filterRows(ranked, filters, shortlist), sort),
    [ranked, filters, shortlist, sort],
  );
  return { selects, filters, shortlist, ranked, shown };
}
