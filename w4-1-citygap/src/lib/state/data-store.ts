"use client";

import { create } from "zustand";
import { loadBuiltInGeometry, loadDemoDataset } from "../data";
import {
  buildCityModel,
  buildLeaderboard,
  simulateAll,
  simulateVacancy,
  type CityModel,
} from "../engine";
import { resolveGeometry } from "../geo/geometry";
import { projectionFor } from "../geo/projection";
import type { Dataset, LeaderboardRow, VacancySimulation } from "../types";
import { clearSavedImport, readSavedImport, saveImport } from "./saved-import";
import { useUiStore } from "./ui-store";

/**
 * The dataset on screen and everything computed from it. Not persisted, apart from an imported
 * dataset, which is saved so a reload keeps it.
 */

export type BatchStatus = "idle" | "running" | "done";

export interface BatchState {
  status: BatchStatus;
  done: number;
  total: number;
  /** Results so far, keyed by vacancy id. Complete when `status` is "done". */
  simulations: Record<string, VacancySimulation>;
  /** Every vacancy × business pair, best first. Empty until the run is done. */
  rows: LeaderboardRow[];
}

const IDLE_BATCH: BatchState = { status: "idle", done: 0, total: 0, simulations: {}, rows: [] };

const BROKEN_IMPORT =
  "The dataset saved in this browser cannot be read. It may come from an older version of CityGap. Return to the demo data, then import your file again.";
const NO_DEMO = "The demo dataset could not be downloaded. Check your connection, then try again.";

export interface DataState {
  status: "loading" | "ready" | "error";
  /** What went wrong and what to do about it, ready to show. */
  error: string | null;
  model: CityModel | null;
  batch: BatchState;
  /** Loads the saved import if there is one, otherwise the demo. Safe to call more than once. */
  init: () => Promise<void>;
  /**
   * Replaces the dataset. `saved` is false when the browser had no room to keep it. Rejects, and
   * keeps what is on screen, when the dataset cannot be modeled.
   */
  importDataset: (dataset: Dataset) => Promise<{ saved: boolean }>;
  resetToDemo: () => Promise<void>;
  /** Simulates every storefront. Resolves when done. A second call while running joins the first. */
  runBatch: () => Promise<void>;
}

let initializing: Promise<void> | null = null;
let batchRun: { promise: Promise<void>; abort: AbortController } | null = null;

export const useDataStore = create<DataState>((set, get) => {
  function stopBatch() {
    batchRun?.abort.abort();
    batchRun = null;
  }

  async function show(dataset: Dataset) {
    const builtIn = await loadBuiltInGeometry();
    const projection = projectionFor(dataset.neighborhoods.map((area) => area.centroid));
    const model = buildCityModel(
      dataset,
      resolveGeometry(dataset.neighborhoods, builtIn, projection),
    );
    stopBatch();
    set({ status: "ready", error: null, model, batch: IDLE_BATCH });
  }

  async function load() {
    set({ status: "loading", error: null });
    const saved = await readSavedImport();
    try {
      await show(saved ?? (await loadDemoDataset()));
    } catch (cause) {
      fail(saved ? BROKEN_IMPORT : NO_DEMO, cause);
    }
  }

  function fail(error: string, cause: unknown) {
    console.warn(error, cause);
    initializing = null;
    set({ status: "error", error });
  }

  /** Another dataset starts with the whole city, because what was selected may not exist in it. */
  async function replace(dataset: Dataset) {
    await show(dataset);
    const ui = useUiStore.getState();
    ui.clearSelection();
    ui.setView(null);
  }

  return {
    status: "loading",
    error: null,
    model: null,
    batch: IDLE_BATCH,

    init: () => (initializing ??= load()),

    importDataset: async (dataset) => {
      await replace(dataset);
      return { saved: await saveImport(dataset) };
    },

    resetToDemo: async () => {
      try {
        const demo = await loadDemoDataset();
        await clearSavedImport();
        await replace(demo);
      } catch (cause) {
        fail(NO_DEMO, cause);
      }
    },

    runBatch: () => {
      const { model, batch } = get();
      if (!model || batch.status === "done") return Promise.resolve();
      if (batchRun) return batchRun.promise;
      const abort = new AbortController();
      const total = model.dataset.vacancies.length;
      set({ batch: { ...IDLE_BATCH, status: "running", total } });
      const promise = simulateAll(model, {
        signal: abort.signal,
        onProgress: (done, _total, latest) => {
          if (abort.signal.aborted) return;
          set(({ batch: current }) => ({
            batch: {
              ...current,
              done,
              simulations: {
                ...current.simulations,
                ...Object.fromEntries(latest.map((result) => [result.vacancyId, result])),
              },
            },
          }));
        },
      })
        .then((simulations) => {
          if (abort.signal.aborted) return;
          set({
            batch: {
              status: "done",
              done: total,
              total,
              simulations,
              rows: buildLeaderboard(model, simulations),
            },
          });
        })
        .catch((cause: unknown) => {
          if (!abort.signal.aborted) throw cause;
        })
        .finally(() => {
          if (batchRun?.abort === abort) batchRun = null;
        });
      batchRun = { promise, abort };
      return promise;
    },
  };
});

const cache = new WeakMap<CityModel, Map<string, VacancySimulation>>();

/** One storefront's simulation, computed once per dataset. Undefined for an unknown id. */
export function getSimulation(model: CityModel, vacancyId: string): VacancySimulation | undefined {
  if (!model.vacancyById.has(vacancyId)) return undefined;
  const fromBatch = useDataStore.getState();
  if (fromBatch.model === model && fromBatch.batch.simulations[vacancyId]) {
    return fromBatch.batch.simulations[vacancyId];
  }
  let known = cache.get(model);
  if (!known) cache.set(model, (known = new Map()));
  let simulation = known.get(vacancyId);
  if (!simulation) known.set(vacancyId, (simulation = simulateVacancy(model, vacancyId)));
  return simulation;
}
