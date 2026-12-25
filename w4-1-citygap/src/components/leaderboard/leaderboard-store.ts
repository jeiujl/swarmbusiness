"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_SORT,
  DESCENDING_FIRST,
  NO_FILTERS,
  SORT_KEYS,
  type LeaderboardFilters,
  type LeaderboardScope,
  type LeaderboardSort,
  type SortKey,
} from "@/lib/report/leaderboard-view";
import {
  browserStorage,
  isFlag,
  isOneOf,
  isText,
  stillValid,
  type Checks,
} from "@/lib/state/browser-storage";
import { USE_IDS } from "@/lib/types";

/** Which rows are listed and in what order, kept in this browser so a reload shows the same list. */
interface LeaderboardChoices {
  scope: LeaderboardScope;
  filters: LeaderboardFilters;
  sort: LeaderboardSort;
}

interface LeaderboardState extends LeaderboardChoices {
  setScope: (scope: LeaderboardScope) => void;
  setFilters: (change: Partial<LeaderboardFilters>) => void;
  clearFilters: () => void;
  /** Sorts by a column, most useful rows first. Choosing the same column again reverses it. */
  sortBy: (key: SortKey) => void;
}

const isLimit = (value: unknown) => value === null || Number.isFinite(value);

const FILTER_CHECKS: Checks<LeaderboardFilters> = {
  query: isText,
  use: isOneOf([...USE_IDS, "any"]),
  place: isText,
  fit: isOneOf(["any", "workable", "strong"]),
  minSqft: isLimit,
  maxSqft: isLimit,
  maxRentPsf: isLimit,
  maxPaybackMonths: isLimit,
  minDaysVacant: isLimit,
  shortlistOnly: isFlag,
};
const SORT_CHECKS: Checks<LeaderboardSort> = { key: isOneOf(SORT_KEYS), descending: isFlag };

export const useLeaderboardStore = create<LeaderboardState>()(
  persist(
    (set) => ({
      scope: "best",
      filters: NO_FILTERS,
      sort: DEFAULT_SORT,
      setScope: (scope) => set({ scope }),
      setFilters: (change) => set((state) => ({ filters: { ...state.filters, ...change } })),
      clearFilters: () => set({ filters: NO_FILTERS }),
      sortBy: (key) =>
        set(({ sort }) => ({
          sort: {
            key,
            descending: sort.key === key ? !sort.descending : DESCENDING_FIRST[key],
          },
        })),
    }),
    {
      name: "citygap-leaderboard",
      version: 1,
      /* `merge` checks every value, so what still fits from another version is kept. */
      migrate: (saved) => saved as LeaderboardChoices,
      storage: browserStorage(),
      /* The server has no localStorage. `LeaderboardScreen` rehydrates after the first paint. */
      skipHydration: true,
      partialize: ({ scope, filters, sort }): LeaderboardChoices => ({ scope, filters, sort }),
      merge: (saved, current) => {
        const past = (saved ?? {}) as Partial<LeaderboardChoices>;
        return {
          ...current,
          scope: past.scope === "pairs" ? "pairs" : "best",
          filters: { ...current.filters, ...stillValid(past.filters, FILTER_CHECKS) },
          sort: { ...current.sort, ...stillValid(past.sort, SORT_CHECKS) },
        };
      },
    },
  ),
);
