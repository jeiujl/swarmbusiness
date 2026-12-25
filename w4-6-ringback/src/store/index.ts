"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { defaultSettings } from "@/data/settings";
import { buildSeed, type Seed } from "@/data/seed";
import { DEFAULT_SHOP_ID, SHOPS } from "@/data/shops";
import { resolveActivity, type Activity } from "@/lib/resolve";
import { PROSPECTING_LIMITS, sanitizeSettings } from "@/lib/settings";
import { at, DEMO_CLOCK, getDemoDay, parseLocal, toLocalIso } from "@/lib/time";
import {
  CALL_DISPOSITIONS,
  CALL_RESULTS,
  JOB_STATUSES,
  PROSPECT_STAGES,
  URGENCIES,
  type AgencyProfile,
  type ArrivalSlot,
  type CallEvent,
  type Caller,
  type DayKey,
  type Job,
  type JobPatch,
  type LocalIso,
  type ProspectPatch,
  type ResolvedCall,
  type ResolvedJob,
  type Shop,
  type ShopId,
  type ShopSettings,
  type ThreadMessage,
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
  /** Whose name goes under a draft on the prospecting screen. Blank until somebody types it. */
  agency: AgencyProfile;
  /** Progress with each prospect, by prospect id. It belongs to the agency, so no shop changes it. */
  prospects: Record<string, ProspectPatch>;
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

const isShop = (id: unknown): id is ShopId => SHOPS.some((shop) => shop.id === id);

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

/** One month per shop. The day only moves on a server, which may stay up for weeks. */
const seeds = new Map<ShopId, { day: DayKey; seed: Seed }>();

function seedFor(shopId: ShopId, day: DayKey): Seed {
  const known = seeds.get(shopId);
  if (known?.day === day) return known.seed;
  const seed = buildSeed(getShop(shopId), day);
  seeds.set(shopId, { day, seed });
  return seed;
}

/* ------------------------------------------------------------------ */
/* What a browser hands back                                           */
/* ------------------------------------------------------------------ */

/*
 * Storage is user-editable and outlives releases, so nothing in it is taken on trust. One bad field
 * in a saved call would otherwise break every screen, on every visit, in front of a prospect.
 */

type Check = (value: unknown) => boolean;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isText: Check = (value) => typeof value === "string";
const isFlag: Check = (value) => typeof value === "boolean";
/** JSON has no NaN or Infinity, so a number out of storage is a real one. */
const isAmount: Check = (value) => typeof value === "number" && value >= 0;
/** Catches "2026-13-40T99:00:00" too: it reads as some other date and comes back different. */
const isMoment: Check = (value) =>
  typeof value === "string" &&
  /^\d{4}(-\d{2}){2}T\d{2}(:\d{2}){2}$/.test(value) &&
  toLocalIso(parseLocal(value)) === value;

const oneOf =
  (options: readonly unknown[]): Check =>
  (value) =>
    options.includes(value);
const orNull =
  (check: Check): Check =>
  (value) =>
    value === null || check(value);
const ifPresent =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value);
const listOf =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) && value.every(check);
/** Typed by key, so a field added to the type has to be checked here before this compiles. */
const shape =
  <Shape>(fields: Record<keyof Shape, Check>) =>
  (value: unknown): value is Shape =>
    isRecord(value) && Object.entries<Check>(fields).every(([field, check]) => check(value[field]));

const isSlot = shape<ArrivalSlot>({ start: isMoment, windowMin: isAmount });
/** A job given to someone who has left would sit in a row the board does not draw. */
const isTech = oneOf(SHOPS.flatMap((shop) => shop.techs.map((tech) => tech.id)));

const PATCH_FIELDS: Record<keyof JobPatch, Check> = {
  status: oneOf(JOB_STATUSES),
  techId: orNull(isTech),
  slot: orNull(isSlot),
  note: isText,
  valueOverride: orNull(isAmount),
};

const isSavedJob = shape<Job>({
  ...PATCH_FIELDS,
  id: isText,
  shopId: isShop,
  callId: isText,
  createdAt: isMoment,
  issueId: isText,
  urgency: oneOf(URGENCIES.filter((urgency) => urgency !== "none")),
  customer: isText,
  area: isText,
  address: orNull(isText),
  rescheduled: isFlag,
  ownerAlerted: isFlag,
  source: oneOf(["simulated"]),
});

const isSavedCall = shape<CallEvent>({
  id: isText,
  shopId: isShop,
  at: isMoment,
  disposition: oneOf(CALL_DISPOSITIONS),
  caller: shape<Caller>({
    firstName: orNull(isText),
    maskedNumber: isText,
    area: orNull(isText),
  }),
  issueId: orNull(isText),
  urgency: oneOf(URGENCIES),
  durationSec: isAmount,
  textBackSec: orNull(isAmount),
  replied: isFlag,
  result: oneOf(CALL_RESULTS),
  jobId: orNull(isText),
  note: isText,
  source: oneOf(["simulated"]),
  scenarioId: orNull(isText),
  thread: orNull(
    listOf(
      shape<ThreadMessage>({
        id: isText,
        from: oneOf(["ringback", "caller", "system"]),
        text: isText,
        at: isMoment,
        keywords: ifPresent(listOf(isText)),
        photo: ifPresent(isText),
      }),
    ),
  ),
});

/** A call and its job must point at each other, or the log and the board would disagree. */
const isSavedRun = (value: unknown): value is SimRecord =>
  isRecord(value) &&
  isSavedCall(value.call) &&
  (value.job === null
    ? value.call.jobId === null
    : isSavedJob(value.job) &&
      value.job.callId === value.call.id &&
      value.job.id === value.call.jobId);

/**
 * The same call played again, or two windows that each filed a job under the next free number. Only
 * one can stay: calls find their job by its number.
 */
const isSameRun = (a: SimRecord, b: SimRecord) =>
  a.call.id === b.call.id || (a.job !== null && a.job.id === b.job?.id);

function savedRuns(value: unknown): SimRecord[] {
  const runs = Array.isArray(value) ? value.filter(isSavedRun) : [];
  return runs.filter((run, index) => !runs.slice(index + 1).some((later) => isSameRun(run, later)));
}

const textUpTo =
  (most: number): Check =>
  (value) =>
    typeof value === "string" && value.length <= most;

const PROSPECT_FIELDS: Record<keyof ProspectPatch, Check> = {
  stage: oneOf(PROSPECT_STAGES),
  draft: textUpTo(PROSPECTING_LIMITS.draft),
  note: textUpTo(PROSPECTING_LIMITS.note),
};

const isAgency = shape<AgencyProfile>({
  sender: textUpTo(PROSPECTING_LIMITS.sender),
  agency: textUpTo(PROSPECTING_LIMITS.agency),
});

/** Edits by id, keeping the good fields of each and dropping those with none. */
function savedPatches<Patch extends object>(
  value: unknown,
  fields: Readonly<Record<keyof Patch, Check>>,
): Record<string, Patch> {
  if (!isRecord(value)) return {};
  const checks = Object.entries<Check>(fields);
  return Object.fromEntries(
    Object.entries(value).flatMap(([id, patch]) => {
      if (!isRecord(patch)) return [];
      const good = checks.filter(([field, check]) => field in patch && check(patch[field]));
      if (good.length === 0) return [];
      return [[id, Object.fromEntries(good.map(([field]) => [field, patch[field]])) as Patch]];
    }),
  );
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

function initialState(): DemoState {
  return {
    activityDay: demoDay(),
    activeShopId: DEFAULT_SHOP_ID,
    settings: {},
    jobPatches: {},
    runs: [],
    agency: { sender: "", agency: "" },
    prospects: {},
  };
}

function restore(persisted: unknown): Partial<DemoState> {
  if (!isRecord(persisted)) return {};
  const restored: Partial<DemoState> = {};

  if (isShop(persisted.activeShopId)) restored.activeShopId = persisted.activeShopId;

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

  if (isAgency(persisted.agency)) restored.agency = persisted.agency;
  restored.prospects = savedPatches<ProspectPatch>(persisted.prospects, PROSPECT_FIELDS);

  // Settings and prospecting carry over from day to day. Yesterday's simulated calls and board edits
  // do not: every demo day opens on a clean board.
  if (persisted.activityDay === demoDay()) {
    restored.jobPatches = savedPatches<JobPatch>(persisted.jobPatches, PATCH_FIELDS);
    restored.runs = savedRuns(persisted.runs);
  }
  return restored;
}

const useDemo = create<DemoState>()(
  persist(initialState, {
    name: STORAGE_KEY,
    version: 1,
    storage: createJSONStorage(() => safeStorage),
    merge: (persisted, current) => ({ ...current, ...restore(persisted) }),
  }),
);

/**
 * The simulator's clock while a call plays back. Null shows the resting demo time. Kept out of the
 * saved store, which rewrites localStorage on every change: this one changes several times a second.
 */
const useClock = create<{ now: LocalIso | null }>()(() => ({ now: null }));

// Two windows of the same demo (a shared screen and a private one) stay in step.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) void useDemo.persist.rehydrate();
  });
}

/** What the owner changed, or the factory settings for a shop nobody has touched. */
function settingsFor({ settings }: DemoState, shopId: ShopId): ShopSettings {
  const edited = Object.hasOwn(settings, shopId) ? settings[shopId] : undefined;
  return edited ?? getDefaultSettings(shopId);
}

/**
 * Recent answers, newest first. React compares by reference, so the same state must give the same
 * object back. More than one is kept because hydration asks for the first state and the current one
 * in turn, and each would push the other out.
 */
const recentActivity: { inputs: readonly unknown[]; value: Activity }[] = [];
const RECENT_ACTIVITY = 6;

function activityFor(state: DemoState, shopId: ShopId): Activity {
  const settings = settingsFor(state, shopId);
  const day = demoDay();
  const inputs = [shopId, settings, state.runs, state.jobPatches, day];
  const known = recentActivity.find((entry) =>
    entry.inputs.every((input, index) => input === inputs[index]),
  );
  if (known) return known.value;

  const seed = seedFor(shopId, day);
  const runs = state.runs.filter((run) => run.call.shopId === shopId);
  const value = resolveActivity({
    shop: getShop(shopId),
    settings,
    calls: [...seed.calls, ...runs.map((run) => run.call)],
    jobs: [...seed.jobs, ...runs.flatMap((run) => (run.job ? [run.job] : []))],
    patches: state.jobPatches,
  });
  recentActivity.unshift({ inputs, value });
  recentActivity.splice(RECENT_ACTIVITY);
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
  return useDemo((state) => settingsFor(state, state.activeShopId));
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

export function useAgency(): AgencyProfile {
  return useDemo((state) => state.agency);
}

/** What has been written down about each prospect so far, by prospect id. */
export function useProspectPatches(): Readonly<Record<string, ProspectPatch>> {
  return useDemo((state) => state.prospects);
}

/** The clock on the wall: 7:42 PM at rest, or the caller's time while the simulator plays. */
export function useDemoNow(): LocalIso {
  return useClock((state) => state.now) ?? at(demoDay(), DEMO_CLOCK);
}

/* ------------------------------------------------------------------ */
/* Reading, outside React                                              */
/* ------------------------------------------------------------------ */

export function getActiveShop(): Shop {
  return getShop(useDemo.getState().activeShopId);
}

export function getSettings(shopId: ShopId): ShopSettings {
  return settingsFor(useDemo.getState(), shopId);
}

export function getActivity(shopId: ShopId): Activity {
  return activityFor(useDemo.getState(), shopId);
}

/* ------------------------------------------------------------------ */
/* Changing things                                                     */
/* ------------------------------------------------------------------ */

/** A field passed as undefined means "not this one", the same as leaving it out. */
const given = <Fields extends object>(change: Fields): Partial<Fields> =>
  Object.fromEntries(
    Object.entries(change).filter(([, value]) => value !== undefined),
  ) as Partial<Fields>;

export function setActiveShop(shopId: ShopId): void {
  if (!isShop(shopId)) return;
  useDemo.setState({ activeShopId: shopId });
  setClock(null);
}

/** Saves immediately. Pass a partial, or a function of the current settings. */
export function updateSettings(
  shopId: ShopId,
  change: Partial<ShopSettings> | ((current: ShopSettings) => ShopSettings),
): void {
  if (!isShop(shopId)) return;
  useDemo.setState((state) => {
    const current = settingsFor(state, shopId);
    const next = typeof change === "function" ? change(current) : { ...current, ...given(change) };
    return { settings: { ...state.settings, [shopId]: next } };
  });
}

export function resetSettings(shopId: ShopId): void {
  useDemo.setState((state) => ({
    settings: Object.fromEntries(Object.entries(state.settings).filter(([id]) => id !== shopId)),
  }));
}

/** Edits a job on the board. Fields that are left out stay as they are. */
export function updateJob(jobId: string, patch: JobPatch): void {
  useDemo.setState((state) => ({
    jobPatches: { ...state.jobPatches, [jobId]: { ...state.jobPatches[jobId], ...given(patch) } },
  }));
}

/**
 * Adds a finished run to the log and the board. Running the same scenario again replaces its earlier
 * result, so rehearsing a demo never fills the board with copies.
 */
export function recordRun(record: SimRecord): void {
  useDemo.setState((state) => {
    const replaced = state.runs.filter((run) => isSameRun(run, record));
    // Edits were made to the earlier result, so they go with it.
    const jobPatches = { ...state.jobPatches };
    for (const { job } of [...replaced, record]) {
      if (job) delete jobPatches[job.id];
    }
    return { jobPatches, runs: [...state.runs.filter((run) => !replaced.includes(run)), record] };
  });
}

/**
 * Takes a simulated call and its job off the log and the board. The simulator does this when the same
 * call starts again, so its ticket is not already on the board while the conversation plays.
 */
export function discardRun(callId: string): void {
  useDemo.setState((state) => {
    const gone = state.runs.filter((run) => run.call.id === callId);
    if (gone.length === 0) return state;
    const jobPatches = { ...state.jobPatches };
    for (const { job } of gone) if (job) delete jobPatches[job.id];
    return { jobPatches, runs: state.runs.filter((run) => !gone.includes(run)) };
  });
}

export function updateAgency(change: Partial<AgencyProfile>): void {
  useDemo.setState((state) => ({ agency: { ...state.agency, ...given(change) } }));
}

/** Writes something down about a prospect. A field passed as null goes back to how it started. */
export function updateProspect(
  prospectId: string,
  change: { [Field in keyof ProspectPatch]?: ProspectPatch[Field] | null },
): void {
  useDemo.setState(({ prospects }) => {
    const { [prospectId]: known, ...others } = prospects;
    const merged = Object.entries({ ...known, ...given(change) });
    const kept = merged.filter(([, value]) => value !== null);
    return {
      prospects: kept.length > 0 ? { ...others, [prospectId]: Object.fromEntries(kept) } : others,
    };
  });
}

/** Points the wall clock at a moment in the simulated call. Null returns it to 7:42 PM. */
export function setClock(value: LocalIso | null): void {
  useClock.setState({ now: value });
}

/** Clears simulated calls and board edits. Settings and prospecting stay. */
export function resetActivity(): void {
  useDemo.setState({ jobPatches: {}, runs: [] });
  setClock(null);
}

/** Back to the factory demo, keeping only the shop on screen. */
export function resetDemo(): void {
  useDemo.setState({ ...initialState(), activeShopId: useDemo.getState().activeShopId });
  setClock(null);
}
