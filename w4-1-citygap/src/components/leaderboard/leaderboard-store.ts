"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_SORT,
  DESCENDING_FIRST,
  NO_FILTERS,
  type LeaderboardFilters,
  type LeaderboardScope,
  type LeaderboardSort,
  type SortKey,
} from "@/lib/report/leaderboard-view";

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
      storage: createJSONStorage(() => localStorage),
      /* The server has no localStorage. `LeaderboardScreen` rehydrates after the first paint. */
      skipHydration: true,
      partialize: ({ scope, filters, sort }): LeaderboardChoices => ({ scope, filters, sort }),
      merge: (saved, current) => {
        const past = (saved ?? {}) as Partial<LeaderboardChoices>;
        return { ...current, ...past, filters: { ...current.filters, ...past.filters } };
      },
    },
  ),
);
