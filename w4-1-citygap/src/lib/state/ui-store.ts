"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { CATEGORY_IDS, type CategoryId, type UseId } from "../types";
import { UI_STORAGE_KEY } from "./storage-keys";

/** What the person has chosen to look at. Kept in localStorage so a reload picks up where they left off. */

export type MapMetric = "opportunity" | "leakage" | "income" | "population";
export type Theme = "day" | "night";

export interface MapLayers {
  businesses: boolean;
  vacancies: boolean;
  transit: boolean;
  contours: boolean;
}

/** Position of the map sheet: the centre in map units and the zoom factor, 1 being the whole city. */
export interface MapView {
  u: number;
  v: number;
  zoom: number;
}

interface PersistedUi {
  theme: Theme;
  metric: MapMetric;
  /** Which category the opportunity and leakage choropleths show. "all" blends every category. */
  metricCategory: CategoryId | "all";
  layers: MapLayers;
  /** Categories whose businesses are drawn. */
  visibleCategories: CategoryId[];
  neighborhoodId: string | null;
  vacancyId: string | null;
  /** The business type in focus inside the storefront panel. null follows the winner. */
  activeUse: UseId | null;
  /** Storefronts saved for later, newest first. */
  shortlist: string[];
  /** null until the person moves the map. */
  view: MapView | null;
  /** The panel to the right of the map. Selecting something opens it. */
  panelOpen: boolean;
}

export interface UiState extends PersistedUi {
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setMetric: (metric: MapMetric) => void;
  setMetricCategory: (category: CategoryId | "all") => void;
  setLayer: (layer: keyof MapLayers, on: boolean) => void;
  toggleCategory: (category: CategoryId) => void;
  setVisibleCategories: (categories: CategoryId[]) => void;
  /** Selecting a neighborhood closes any open storefront. null clears both. */
  selectNeighborhood: (id: string | null) => void;
  /** Pass the storefront's neighborhood so the map can show where it is. */
  selectVacancy: (id: string | null, neighborhoodId?: string) => void;
  setActiveUse: (use: UseId | null) => void;
  toggleShortlist: (vacancyId: string) => void;
  setView: (view: MapView | null) => void;
  setPanelOpen: (open: boolean) => void;
  /** Drops selections that do not exist in a newly loaded dataset. */
  clearSelection: () => void;
}

const DEFAULTS: PersistedUi = {
  theme: "day",
  metric: "opportunity",
  metricCategory: "all",
  layers: { businesses: false, vacancies: true, transit: true, contours: true },
  visibleCategories: [...CATEGORY_IDS],
  neighborhoodId: null,
  vacancyId: null,
  activeUse: null,
  shortlist: [],
  view: null,
  panelOpen: true,
};

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((state) => ({ theme: state.theme === "day" ? "night" : "day" })),
      setMetric: (metric) => set({ metric }),
      setMetricCategory: (metricCategory) => set({ metricCategory }),
      setLayer: (layer, on) => set((state) => ({ layers: { ...state.layers, [layer]: on } })),
      toggleCategory: (category) =>
        set((state) => ({
          visibleCategories: state.visibleCategories.includes(category)
            ? state.visibleCategories.filter((id) => id !== category)
            : CATEGORY_IDS.filter((id) => id === category || state.visibleCategories.includes(id)),
        })),
      setVisibleCategories: (visibleCategories) => set({ visibleCategories }),
      selectNeighborhood: (neighborhoodId) =>
        set((state) => ({
          neighborhoodId,
          vacancyId: null,
          activeUse: null,
          panelOpen: neighborhoodId !== null || state.panelOpen,
        })),
      selectVacancy: (vacancyId, neighborhoodId) =>
        set((state) => ({
          vacancyId,
          neighborhoodId: neighborhoodId ?? state.neighborhoodId,
          activeUse: null,
          panelOpen: vacancyId !== null || state.panelOpen,
        })),
      setActiveUse: (activeUse) => set({ activeUse }),
      toggleShortlist: (vacancyId) =>
        set((state) => ({
          shortlist: state.shortlist.includes(vacancyId)
            ? state.shortlist.filter((id) => id !== vacancyId)
            : [vacancyId, ...state.shortlist],
        })),
      setView: (view) => set({ view }),
      setPanelOpen: (panelOpen) => set({ panelOpen }),
      clearSelection: () => set({ neighborhoodId: null, vacancyId: null, activeUse: null }),
    }),
    {
      name: UI_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      /* The server has no localStorage. `AppBoot` rehydrates after the first paint. */
      skipHydration: true,
      partialize: (state): PersistedUi =>
        Object.fromEntries(
          Object.keys(DEFAULTS).map((key) => [key, state[key as keyof PersistedUi]]),
        ) as unknown as PersistedUi,
      merge: (saved, current) => {
        const past = (saved ?? {}) as Partial<PersistedUi>;
        return { ...current, ...past, layers: { ...current.layers, ...past.layers } };
      },
    },
  ),
);
