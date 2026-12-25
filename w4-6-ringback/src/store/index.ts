"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { defaultSettings } from "@/data/settings";
import { buildSeed, type Seed } from "@/data/seed";
import { DEFAULT_SHOP_ID, SHOPS } from "@/data/shops";
import { resolveActivity, type Activity } from "@/lib/resolve";
import { sanitizeSettings } from "@/lib/settings";
import { at, DEMO_CLOCK, getDemoDay } from "@/lib/time";
import type {
  CallEvent,
  DayKey,
  Job,
  JobPatch,
  LocalIso,
  ResolvedCall,
  ResolvedJob,
  Shop,
  ShopId,
  ShopSettings,
} from "@/lib/types";

const STORAGE_KEY = "ringback:v1";

/** What a finished simulator run adds to the demo. */
export interface SimRecord {
  call: CallEvent;
  job: Job | null;
}

interface DemoState {
  /** The demo day `runs` and `jobPatches` belong to. */
  activityDay: DayKey;
  activeShopId: ShopId;
  /** Only shops whose settings were edited. The rest use the factory settings. */
  settings: Record<ShopId, ShopSettings>;
  /** Board edits by job id. */
  jobPatches: Record<string, JobPatch>;
  /** Finished simulator runs, oldest first. */
  runs: SimRecord[];
  /** The simulator's clock while a call plays back. Null shows the resting demo time. */
  clock: LocalIso | null;
}

/* ------------------------------------------------------------------ */
/* Stable lookups                                                      */
/* ------------------------------------------------------------------ */

let sessionDay: DayKey | null = null;

/**
 * Fixed for the life of the tab, so a demo that runs past midnight never reshuffles itself. The
 * server has no session and no shop clock, so it always works the day out afresh.
 */
export function demoDay(): DayKey {
  if (typeof window === "undefined") return getDemoDay();
  return (sessionDay ??= getDemoDay());
}

export function getShops(): readonly Shop[] {
  return SHOPS;
}

export function getShop(id: ShopId): Shop {
  const shop = SHOPS.find((candidate) => candidate.id === id) ?? SHOPS[0];
  if (!shop) throw new Error("RingBack needs at least one shop.");
  return shop;
}

const factorySettings = new Map<ShopId, ShopSettings>();

export function getDefaultSettings(shopId: ShopId): ShopSettings {
  let settings = factorySettings.get(shopId);
  if (!settings) {
    settings = defaultSettings(getShop(shopId));
    factorySettings.set(shopId, settings);
  }
  return settings;
}

const seeds = new Map<string, Seed>();

function seedFor(shopId: ShopId, day: DayKey): Seed {
  const key = `${shopId}:${day}`;
  let seed = seeds.get(key);
  if (!seed) {
    seed = buildSeed(getShop(shopId), day);
    seeds.set(key, seed);
  }
  return seed;
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

const memory = new Map<string, string>();

/** localStorage that degrades to memory when the browser blocks it (private mode, sandboxed frames). */
const safeStorage: StateStorage = {
  getItem(name) {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return memory.get(name) ?? null;
    }
  },
  setItem(name, value) {
    memory.set(name, value);
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Quota or policy. The in-memory copy keeps this tab working.
    }
  },
  removeItem(name) {
    memory.delete(name);
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Nothing was stored.
    }
  },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function initialState(): DemoState {
  return {
    activityDay: demoDay(),
    activeShopId: DEFAULT_SHOP_ID,
    settings: {},
    jobPatches: {},
    runs: [],
    clock: null,
  };
}

/** Storage is user-editable and outlives releases, so nothing in it is taken on trust. */
function restore(persisted: unknown): Partial<DemoState> {
  if (!isRecord(persisted)) return {};
  const restored: Partial<DemoState> = {};

  if (SHOPS.some((shop) => shop.id === persisted.activeShopId)) {
    restored.activeShopId = persisted.activeShopId as ShopId;
  }

  if (isRecord(persisted.settings)) {
    const settings: Record<ShopId, ShopSettings> = {};
    for (const shop of SHOPS) {
      if (shop.id in persisted.settings) {
        settings[shop.id] = sanitizeSettings(
          persisted.settings[shop.id],
          getDefaultSettings(shop.id),
        );
      }
    }
    restored.settings = settings;
  }

  // Settings carry over from day to day. Yesterday's simulated calls and board edits do not:
  // every demo day opens on a clean board.
  if (persisted.activityDay === demoDay()) {
    if (isRecord(persisted.jobPatches)) {
      restored.jobPatches = persisted.jobPatches as Record<string, JobPatch>;
    }
    if (Array.isArray(persisted.runs)) {
      restored.runs = persisted.runs.filter(
        (run): run is SimRecord =>
          isRecord(run) &&
          isRecord(run.call) &&
          typeof run.call.id === "string" &&
          typeof run.call.at === "string" &&
          (run.job === null || (isRecord(run.job) && typeof run.job.id === "string")),
      );
    }
  }
  return restored;
}

const useDemo = create<DemoState>()(
  persist(initialState, {
    name: STORAGE_KEY,
    version: 1,
    storage: createJSONStorage(() => safeStorage),
    partialize: ({ activityDay, activeShopId, settings, jobPatches, runs }) => ({
      activityDay,
      activeShopId,
      settings,
      jobPatches,
      runs,
    }),
    merge: (persisted, current) => ({ ...current, ...restore(persisted) }),
  }),
);

// Two windows of the same demo (a shared screen and a private one) stay in step.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) void useDemo.persist.rehydrate();
  });
}

const activityCache = new Map<ShopId, { inputs: readonly unknown[]; value: Activity }>();

function activityFor(state: DemoState, shopId: ShopId): Activity {
  const settings = state.settings[shopId] ?? getDefaultSettings(shopId);
  const day = demoDay();
  const inputs = [settings, state.runs, state.jobPatches, day];
  const cached = activityCache.get(shopId);
  if (cached && inputs.every((input, index) => input === cached.inputs[index])) return cached.value;

  const seed = seedFor(shopId, day);
  const runs = state.runs.filter((run) => run.call.shopId === shopId);
  const value = resolveActivity({
    shop: getShop(shopId),
    settings,
    calls: [...seed.calls, ...runs.map((run) => run.call)],
    jobs: [...seed.jobs, ...runs.flatMap((run) => (run.job ? [run.job] : []))],
    patches: state.jobPatches,
  });
  activityCache.set(shopId, { inputs, value });
  return value;
}

/* ------------------------------------------------------------------ */
/* Reading, inside React                                               */
/* ------------------------------------------------------------------ */

const never = () => () => {};

/**
 * False on the server and during hydration, true right after. Anything that depends on today's date
 * or on stored settings renders a skeleton until this is true.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

export function useShops(): readonly Shop[] {
  return SHOPS;
}

export function useActiveShop(): Shop {
  return getShop(useDemo((state) => state.activeShopId));
}

/** Settings of the shop on screen. */
export function useSettings(): ShopSettings {
  return useDemo(
    (state) => state.settings[state.activeShopId] ?? getDefaultSettings(state.activeShopId),
  );
}

/** Every call for the shop on screen, seeded and simulated, newest first. */
export function useCalls(): ResolvedCall[] {
  return useDemo((state) => activityFor(state, state.activeShopId).calls);
}

/** Every job for the shop on screen, newest first. */
export function useJobs(): ResolvedJob[] {
  return useDemo((state) => activityFor(state, state.activeShopId).jobs);
}

export function useDemoDay(): DayKey {
  return demoDay();
}

/** The clock on the wall: 7:42 PM at rest, or the caller's time while the simulator plays. */
export function useDemoNow(): LocalIso {
  return useDemo((state) => state.clock) ?? at(demoDay(), DEMO_CLOCK);
}

/* ------------------------------------------------------------------ */
/* Reading, outside React                                              */
/* ------------------------------------------------------------------ */

export function getActiveShop(): Shop {
  return getShop(useDemo.getState().activeShopId);
}

export function getSettings(shopId: ShopId): ShopSettings {
  return useDemo.getState().settings[shopId] ?? getDefaultSettings(shopId);
}

export function getActivity(shopId: ShopId): Activity {
  return activityFor(useDemo.getState(), shopId);
}

/* ------------------------------------------------------------------ */
/* Changing things                                                     */
/* ------------------------------------------------------------------ */

export function setActiveShop(shopId: ShopId): void {
  if (!SHOPS.some((shop) => shop.id === shopId)) return;
  useDemo.setState({ activeShopId: shopId, clock: null });
}

/** Saves immediately. Pass a partial, or a function of the current settings. */
export function updateSettings(
  shopId: ShopId,
  change: Partial<ShopSettings> | ((current: ShopSettings) => ShopSettings),
): void {
  useDemo.setState((state) => {
    const current = state.settings[shopId] ?? getDefaultSettings(shopId);
    const next = typeof change === "function" ? change(current) : { ...current, ...change };
    return { settings: { ...state.settings, [shopId]: next } };
  });
}

export function resetSettings(shopId: ShopId): void {
  useDemo.setState((state) => ({
    settings: Object.fromEntries(Object.entries(state.settings).filter(([id]) => id !== shopId)),
  }));
}

export function updateJob(jobId: string, patch: JobPatch): void {
  useDemo.setState((state) => ({
    jobPatches: { ...state.jobPatches, [jobId]: { ...state.jobPatches[jobId], ...patch } },
  }));
}

/**
 * Adds a finished run to the log and the board. Running the same scenario again replaces its earlier
 * result, so rehearsing a demo never fills the board with copies.
 */
export function recordRun(record: SimRecord): void {
  useDemo.setState((state) => {
    const jobPatches = { ...state.jobPatches };
    if (record.job) delete jobPatches[record.job.id];
    return {
      activityDay: demoDay(),
      jobPatches,
      runs: [...state.runs.filter((run) => run.call.id !== record.call.id), record],
    };
  });
}

/** Points the wall clock at a moment in the simulated call. Null returns it to 7:42 PM. */
export function setClock(value: LocalIso | null): void {
  useDemo.setState({ clock: value });
}

/** Clears simulated calls and board edits. Settings stay. */
export function resetActivity(): void {
  useDemo.setState({ activityDay: demoDay(), jobPatches: {}, runs: [], clock: null });
}

/** Back to the factory demo, keeping only the shop on screen. */
export function resetDemo(): void {
  useDemo.setState({ ...initialState(), activeShopId: useDemo.getState().activeShopId });
}
