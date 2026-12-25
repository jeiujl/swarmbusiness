"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { toast } from "@/components/ui";
import { USES } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useDataStore, useUiStore, type BatchState } from "@/lib/state";
import { USE_IDS, type UseId, type VacancySimulation } from "@/lib/types";
import { shapesOf } from "./shapes";

/** The citywide run as a person sees it: compute, sweep the sheet from west to east, keep the result. */

/** A business type, or "none" for storefronts where nothing works at the asking rent. */
export type ResultKind = UseId | "none";
export const RESULT_KINDS: readonly ResultKind[] = [...USE_IDS, "none"];

export type RunPhase = "idle" | "computing" | "sweeping" | "shown";

interface RunState {
  phase: RunPhase;
  /** performance.now() when the sweep began. */
  startedAt: number;
  /** The one kind of result to show, or null for all. */
  filter: ResultKind | null;
  setFilter: (filter: ResultKind | null) => void;
  /** Back to the map of demand. The results stay in the data store. */
  hide: () => void;
  /** Simulates every storefront and shows the results arriving. Plays the sweep again on later calls. */
  start: () => Promise<void>;
}

export const SWEEP_MS = 2200;
/** Lets the map reach the whole-city view before the line sets off. */
const SETTLE_MS = 380;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useRunStore = create<RunState>((set, get) => ({
  phase: "idle",
  startedAt: 0,
  filter: null,
  setFilter: (filter) => set({ filter }),
  hide: () => set({ phase: "idle", filter: null }),
  start: async () => {
    if (get().phase === "computing" || get().phase === "sweeping") return;
    const { model, runBatch } = useDataStore.getState();
    if (!model) return;
    set({ phase: "computing", filter: null });
    const { clearSelection, setLayer, setView } = useUiStore.getState();
    clearSelection();
    setLayer("vacancies", true);
    setView(null);

    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    await Promise.all([runBatch(), wait(still ? 0 : SETTLE_MS)]);
    if (useDataStore.getState().batch.status !== "done") {
      set({ phase: "idle" });
      return;
    }
    if (!still) {
      set({ phase: "sweeping", startedAt: performance.now() });
      await wait(SWEEP_MS);
    }
    set({ phase: "shown" });
    toast(`Simulated ${format.plural(model.dataset.vacancies.length, "storefront")}`);
  },
}));

/** The phase, or "idle" when the results belong to a dataset that is no longer on screen. */
export function useRunPhase(): RunPhase {
  const phase = useRunStore((state) => state.phase);
  const done = useDataStore((state) => state.batch.status === "done");
  return done || phase === "computing" ? phase : "idle";
}

export function resultKind(simulation: VacancySimulation): ResultKind {
  return simulation.winner ?? "none";
}

/** Where a storefront lies between the city's western and eastern edge, 0 to 1. */
export function sweepShare(model: CityModel, u: number): number {
  const [west, , east] = shapesOf(model).bounds;
  return Math.min(1, Math.max(0, (u - west) / Math.max(1, east - west)));
}

export interface ResultCount {
  kind: ResultKind;
  label: string;
  count: number;
}

/** Storefronts by their best business type, counting only what the line has passed so far. */
export function countResults(
  model: CityModel,
  simulations: BatchState["simulations"],
  progress: number,
): ResultCount[] {
  const counts = new Map<ResultKind, number>();
  for (const { id, lng, lat } of model.dataset.vacancies) {
    const simulation = simulations[id];
    if (!simulation || sweepShare(model, model.projection.toMap([lng, lat])[0]) > progress)
      continue;
    const kind = resultKind(simulation);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return RESULT_KINDS.map((kind) => ({
    kind,
    label: kind === "none" ? "Nothing works at the asking rent" : USES[kind].label,
    count: counts.get(kind) ?? 0,
  }));
}

const TICK_MS = 50;

/** How far the line has come, 0 to 1. Always 1 when no sweep is running. */
export function useSweepProgress(): number {
  const phase = useRunStore((state) => state.phase);
  const startedAt = useRunStore((state) => state.startedAt);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    if (phase !== "sweeping") return;
    const update = () => setProgress(Math.min(1, (performance.now() - startedAt) / SWEEP_MS));
    const timer = setInterval(update, TICK_MS);
    return () => {
      clearInterval(timer);
      setProgress(0);
    };
  }, [phase, startedAt]);
  return phase === "sweeping" ? progress : 1;
}
