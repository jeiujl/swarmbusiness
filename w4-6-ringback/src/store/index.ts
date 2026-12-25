"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { guestShop } from "@/data/guest";
import { defaultSettings } from "@/data/settings";
import { seedFor } from "@/data/seed";
import { DEFAULT_SHOP_ID, SHOPS } from "@/data/shops";
import { DEMO_CLOCK, getDemoDay } from "@/lib/demo-day";
import { cleanGuest } from "@/lib/guest";
import { fileOf, JOB_FILE_LIMITS, type JobFiles } from "@/lib/job-file";
import { resolveActivity, type Activity } from "@/lib/resolve";
import { PROSPECTING_LIMITS, sanitizeSettings } from "@/lib/settings";
import { canOpenTicket, ticketFor, withTickets } from "@/lib/tickets";
import { at, parseLocal, toLocalIso } from "@/lib/time";
import {
  CALL_DISPOSITIONS,
  CALL_RESULTS,
  GUEST_SHOP_ID,
  JOB_LOG_KINDS,
  JOB_STATUSES,
  LOST_REASONS,
  PROSPECT_STAGES,
  PROSPECT_TRY_RESULTS,
  URGENCIES,
  type AgencyProfile,
  type ArrivalSlot,
  type CallEvent,
  type Caller,
  type DayKey,
  type GuestProfile,
  type Job,
  type JobFile,
  type JobLogEntry,
  type JobPatch,
  type LocalIso,
  type ProspectPatch,
  type ProspectTry,
  type Quote,
  type QuoteLine,
  type ResolvedCall,
  type ResolvedJob,
  type Shop,
  type ShopId,
  type ShopSettings,
  type ThreadMessage,
} from "@/lib/types";
import { revert } from "@/lib/undo";

const STORAGE_KEY = "ringback:v1";

/** What a finished simulator run adds to the demo. */
export interface SimRecord {
  call: CallEvent;
  job: Job | null;
}

interface DemoState {
  /** The demo day `runs` and everything about jobs belong to. */
  activityDay: DayKey;
  activeShopId: ShopId;
  /** The prospect whose name is on the demo, if a rep has put one there. */
  guest: GuestProfile | null;
  /** Only shops whose settings were edited. The rest use the factory settings. */
  settings: Record<ShopId, ShopSettings>;
  /** Board edits by job id. */
  jobPatches: Record<string, JobPatch>;
  /** The log, the quote and whatever else was written down about a job, by job id. */
  jobFiles: Record<string, Partial<JobFile>>;
  /** Tickets somebody opened for calls that had none, oldest first. */
  tickets: Job[];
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

const lists = new WeakMap<GuestProfile, readonly Shop[]>();

/** Every shop in the switcher: the demo shops, then the prospect's. */
function shopsWith(guest: GuestProfile | null): readonly Shop[] {
  if (!guest) return SHOPS;
  const shops = lists.get(guest) ?? [...SHOPS, guestShop(guest)];
  lists.set(guest, shops);
  return shops;
}

/** The first demo shop stands in for one that is not there, so a screen always has a shop to show. */
function shopIn(shops: readonly Shop[], id: unknown): Shop {
  const shop = shops.find((candidate) => candidate.id === id) ?? shops[0];
  if (!shop) throw new Error("RingBack needs at least one shop.");
  return shop;
}

const hasShop = (shops: readonly Shop[], id: unknown): id is ShopId =>
  shops.some((shop) => shop.id === id);

const factorySettings = new WeakMap<Shop, ShopSettings>();

function factoryFor(shop: Shop): ShopSettings {
  const settings = factorySettings.get(shop) ?? defaultSettings(shop);
  factorySettings.set(shop, settings);
  return settings;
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
const isDay: Check = (value) => isMoment(`${String(value)}T00:00:00`);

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
  (check: Check, most = Infinity): Check =>
  (value) =>
    Array.isArray(value) && value.length <= most && value.every(check);
const textUpTo =
  (most: number): Check =>
  (value) =>
    typeof value === "string" && value.length <= most;
/** Typed by key, so a field added to the type has to be checked here before this compiles. */
const shape =
  <Shape>(fields: Record<keyof Shape, Check>) =>
  (value: unknown): value is Shape =>
    isRecord(value) && Object.entries<Check>(fields).every(([field, check]) => check(value[field]));

const isShopId = oneOf([...SHOPS.map((shop) => shop.id), GUEST_SHOP_ID]);
const isSlot = shape<ArrivalSlot>({ start: isMoment, windowMin: isAmount });
/** A job given to someone who has left would sit in a row the board does not draw. */
const isTech = oneOf(SHOPS.flatMap((shop) => shop.techs.map((tech) => tech.id)));

const PATCH_FIELDS: Record<keyof JobPatch, Check> = {
  status: oneOf(JOB_STATUSES),
  techId: orNull(isTech),
  slot: orNull(isSlot),
  note: isText,
  valueOverride: orNull(isAmount),
  customer: isText,
  area: isText,
  address: orNull(isText),
  issueId: isText,
  urgency: oneOf(URGENCIES.filter((urgency) => urgency !== "none")),
};

const jobFrom = (source: Job["source"]) =>
  shape<Job>({
    ...PATCH_FIELDS,
    id: isText,
    shopId: isShopId,
    callId: isText,
    createdAt: isMoment,
    rescheduled: isFlag,
    ownerAlerted: isFlag,
    source: oneOf([source]),
  });
const isSavedJob = jobFrom("simulated");
const isTicket = jobFrom("by_hand");

const isLogEntry = shape<JobLogEntry>({
  at: isMoment,
  kind: oneOf(JOB_LOG_KINDS),
  text: textUpTo(JOB_FILE_LIMITS.entry),
});
/** A discount is below zero, so the only limit is how far. */
const isDollars: Check = (value) =>
  typeof value === "number" && Math.abs(value) <= JOB_FILE_LIMITS.amount;

const FILE_FIELDS: Record<keyof JobFile, Check> = {
  log: listOf(isLogEntry, JOB_FILE_LIMITS.entries),
  quote: orNull(
    shape<Quote>({
      lines: listOf(
        shape<QuoteLine>({ label: textUpTo(JOB_FILE_LIMITS.quoteLabel), amount: isDollars }),
        JOB_FILE_LIMITS.quoteLines,
      ),
      validUntil: isDay,
      note: textUpTo(JOB_FILE_LIMITS.quoteNote),
      sentAt: isMoment,
    }),
  ),
  lostReason: orNull(oneOf(LOST_REASONS)),
  callAt: orNull(isMoment),
};

const isSavedCall = shape<CallEvent>({
  id: isText,
  shopId: isShopId,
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

const PROSPECT_FIELDS: Record<keyof ProspectPatch, Check> = {
  stage: oneOf(PROSPECT_STAGES),
  draft: textUpTo(PROSPECTING_LIMITS.draft),
  note: textUpTo(PROSPECTING_LIMITS.note),
  tries: listOf(shape<ProspectTry>({ at: isMoment, result: oneOf(PROSPECT_TRY_RESULTS) })),
  callAt: isMoment,
};

const isAgency = shape<AgencyProfile>({
  sender: textUpTo(PROSPECTING_LIMITS.sender),
  agency: textUpTo(PROSPECTING_LIMITS.agency),
});

/** One ticket for a call, and one for a number. The later of any two wins, as it does with runs. */
function savedTickets(value: unknown): Job[] {
  const tickets = Array.isArray(value) ? value.filter(isTicket) : [];
  return tickets.reduceRight<Job[]>((kept, ticket) => {
    const taken = kept.some(({ id, callId }) => id === ticket.id || callId === ticket.callId);
    return taken ? kept : [ticket, ...kept];
  }, []);
}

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
    guest: null,
    settings: {},
    jobPatches: {},
    jobFiles: {},
    tickets: [],
    runs: [],
    agency: { sender: "", agency: "" },
    prospects: {},
  };
}

const knownGuests = new Map<string, GuestProfile>();

/** The same profile gives the same object, or a save in another window would redraw every screen. */
function savedGuest(value: unknown): GuestProfile | null {
  const guest = cleanGuest(value);
  if (!guest) return null;
  const key = JSON.stringify(guest);
  const known = knownGuests.get(key) ?? guest;
  knownGuests.set(key, known);
  return known;
}

function restore(persisted: unknown): Partial<DemoState> {
  if (!isRecord(persisted)) return {};
  const guest = savedGuest(persisted.guest);
  const shops = shopsWith(guest);
  const restored: Partial<DemoState> = { guest };

  if (hasShop(shops, persisted.activeShopId)) restored.activeShopId = persisted.activeShopId;

  if (isRecord(persisted.settings)) {
    const settings: Record<ShopId, ShopSettings> = {};
    for (const shop of shops) {
      if (shop.id in persisted.settings) {
        settings[shop.id] = sanitizeSettings(persisted.settings[shop.id], factoryFor(shop));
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
    restored.jobFiles = savedPatches<JobFile>(persisted.jobFiles, FILE_FIELDS);
    restored.tickets = savedTickets(persisted.tickets).filter(({ shopId }) =>
      hasShop(shops, shopId),
    );
    restored.runs = savedRuns(persisted.runs).filter((run) => hasShop(shops, run.call.shopId));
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

const shopOf = ({ guest }: DemoState, shopId: ShopId) => shopIn(shopsWith(guest), shopId);

/** What the owner changed, or the factory settings for a shop nobody has touched. */
function settingsFor(state: DemoState, shopId: ShopId): ShopSettings {
  const edited = Object.hasOwn(state.settings, shopId) ? state.settings[shopId] : undefined;
  return edited ?? factoryFor(shopOf(state, shopId));
}

/**
 * Recent answers, newest first. React compares by reference, so the same state must give the same
 * object back. More than one is kept because hydration asks for the first state and the current one
 * in turn, and each would push the other out.
 */
const recentActivity: { inputs: readonly unknown[]; value: Activity }[] = [];
const RECENT_ACTIVITY = 6;

function activityFor(state: DemoState, shopId: ShopId): Activity {
  const shop = shopOf(state, shopId);
  const settings = settingsFor(state, shopId);
  const day = demoDay();
  const inputs = [shop, settings, state.runs, state.tickets, state.jobPatches, day];
  const known = recentActivity.find((entry) =>
    entry.inputs.every((input, index) => input === inputs[index]),
  );
  if (known) return known.value;

  const seed = seedFor(shop, day);
  const runs = state.runs.filter((run) => run.call.shopId === shop.id);
  const { calls, jobs } = withTickets(
    [...seed.calls, ...runs.map((run) => run.call)],
    state.tickets.filter((ticket) => ticket.shopId === shop.id),
  );
  const value = resolveActivity({
    shop,
    settings,
    calls,
    jobs: [...seed.jobs, ...runs.flatMap((run) => (run.job ? [run.job] : [])), ...jobs],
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

/** The three demo shops, and after them the prospect's while there is one. */
export function useShops(): readonly Shop[] {
  return shopsWith(useDemo((state) => state.guest));
}

export function useActiveShop(): Shop {
  return useDemo((state) => shopOf(state, state.activeShopId));
}

/** What a rep typed about the prospect on the demo. Null when the demo shows only its own shops. */
export function useGuest(): GuestProfile | null {
  return useDemo((state) => state.guest);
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

/** The log, the quote and the rest of what was written down about every job. Read one with `fileOf`. */
export function useJobFiles(): JobFiles {
  return useDemo((state) => state.jobFiles);
}

/** Everything on file about one job. Blank for a job nobody has worked on. */
export function useJobFile(jobId: string): JobFile {
  return useDemo((state) => fileOf(state.jobFiles, jobId));
}

/** What has been written down about each prospect so far, by prospect id. */
export function useProspectPatches(): Readonly<Record<string, ProspectPatch>> {
  return useDemo((state) => state.prospects);
}

const nowFrom = ({ now }: { now: LocalIso | null }) => now ?? at(demoDay(), DEMO_CLOCK);

/** The clock on the wall: 7:42 PM at rest, or the caller's time while the simulator plays. */
export function useDemoNow(): LocalIso {
  return useClock(nowFrom);
}

/* ------------------------------------------------------------------ */
/* Reading, outside React                                              */
/* ------------------------------------------------------------------ */

export function getShops(): readonly Shop[] {
  return shopsWith(useDemo.getState().guest);
}

export function getShop(shopId: ShopId): Shop {
  return shopOf(useDemo.getState(), shopId);
}

export function getActiveShop(): Shop {
  return getShop(useDemo.getState().activeShopId);
}

export function getDefaultSettings(shopId: ShopId): ShopSettings {
  return factoryFor(getShop(shopId));
}

export function getSettings(shopId: ShopId): ShopSettings {
  return settingsFor(useDemo.getState(), shopId);
}

export function getActivity(shopId: ShopId): Activity {
  return activityFor(useDemo.getState(), shopId);
}

export function getJobFile(jobId: string): JobFile {
  return fileOf(useDemo.getState().jobFiles, jobId);
}

export function getDemoNow(): LocalIso {
  return nowFrom(useClock.getState());
}

/* ------------------------------------------------------------------ */
/* Changing things                                                     */
/* ------------------------------------------------------------------ */

/** A field passed as undefined means "not this one", the same as leaving it out. */
const given = <Fields extends object>(change: Fields): Partial<Fields> =>
  Object.fromEntries(
    Object.entries(change).filter(([, value]) => value !== undefined),
  ) as Partial<Fields>;

const without = <Value>(entries: Record<string, Value>, drop: (key: string) => boolean) =>
  Object.fromEntries(Object.entries(entries).filter(([key]) => !drop(key)));

/** The state without anything that was written down about these jobs. */
const withoutJobs = ({ jobPatches, jobFiles }: DemoState, drop: (jobId: string) => boolean) => ({
  jobPatches: without(jobPatches, drop),
  jobFiles: without(jobFiles, drop),
});

/**
 * Makes a change and returns what takes it back. Everything the change touched goes back to exactly how
 * it was, down to edits that were never made. Anything done since stays, in this window or another.
 */
export function undoable(change: () => void): () => void {
  const before = useDemo.getState();
  change();
  const after = useDemo.getState();
  return () => useDemo.setState((now) => revert(before, after, now));
}

export function setActiveShop(shopId: ShopId): void {
  if (!hasShop(getShops(), shopId)) return;
  useDemo.setState({ activeShopId: shopId });
  setClock(null);
}

/**
 * Puts a prospect's shop on the demo and switches to it. Null takes it off again. Either way nothing is
 * left of the shop that was there before: its calls and its settings belonged to somebody else. A
 * profile without a name, a trade, a city and a region is ignored.
 *
 * Returns what brings the earlier shop back with everything that was done to it. That does nothing once
 * yet another prospect has been put on.
 */
export function setGuest(profile: GuestProfile | null): () => void {
  const guest = savedGuest(profile);
  if (profile && !guest) return () => {};
  const undo = undoable(() => replaceGuest(guest));
  return () => {
    if (useDemo.getState().guest !== guest) return;
    undo();
    setClock(null);
  };
}

function replaceGuest(guest: GuestProfile | null): void {
  useDemo.setState((state) => {
    const before = shopsWith(state.guest).find(({ id }) => id === GUEST_SHOP_ID);
    const leaving = state.activeShopId === GUEST_SHOP_ID ? DEFAULT_SHOP_ID : state.activeShopId;
    return {
      guest,
      activeShopId: guest ? GUEST_SHOP_ID : leaving,
      settings: without(state.settings, (id) => id === GUEST_SHOP_ID),
      runs: state.runs.filter((run) => run.call.shopId !== GUEST_SHOP_ID),
      tickets: state.tickets.filter((ticket) => ticket.shopId !== GUEST_SHOP_ID),
      ...(before && withoutJobs(state, (jobId) => jobId.startsWith(`${before.code}-`))),
    };
  });
  setClock(null);
}

/** Saves immediately. Pass a partial, or a function of the current settings. */
export function updateSettings(
  shopId: ShopId,
  change: Partial<ShopSettings> | ((current: ShopSettings) => ShopSettings),
): void {
  if (!hasShop(getShops(), shopId)) return;
  useDemo.setState((state) => {
    const current = settingsFor(state, shopId);
    const next = typeof change === "function" ? change(current) : { ...current, ...given(change) };
    return { settings: { ...state.settings, [shopId]: next } };
  });
}

export function resetSettings(shopId: ShopId): void {
  useDemo.setState((state) => ({ settings: without(state.settings, (id) => id === shopId) }));
}

/** Edits a job on the board. Fields that are left out stay as they are. */
export function updateJob(jobId: string, patch: JobPatch): void {
  useDemo.setState((state) => ({
    jobPatches: { ...state.jobPatches, [jobId]: { ...state.jobPatches[jobId], ...given(patch) } },
  }));
}

/** Everything one step of work changes about a job. */
export interface JobWork extends Partial<Omit<JobFile, "log">> {
  patch?: JobPatch;
  /** What was done, in the past tense. Stamped with the clock on the wall and added to the log. */
  log?: readonly Omit<JobLogEntry, "at">[];
}

/**
 * Works on a job: the ticket and what is written down about it change together, so no screen ever shows
 * half a step. Returns what takes the step back.
 */
export function workOnJob(jobId: string, { patch, log = [], ...changes }: JobWork): () => void {
  const now = getDemoNow();
  const entries = log.map((entry) => ({
    at: now,
    kind: entry.kind,
    text: entry.text.slice(0, JOB_FILE_LIMITS.entry),
  }));
  return undoable(() => {
    if (patch) updateJob(jobId, patch);
    useDemo.setState(({ jobFiles }) => {
      const file = Object.hasOwn(jobFiles, jobId) ? jobFiles[jobId] : undefined;
      const added: Partial<JobFile> = given(changes);
      if (entries.length > 0) {
        added.log = [...(file?.log ?? []), ...entries].slice(-JOB_FILE_LIMITS.entries);
      }
      if (Object.keys(added).length === 0) return {};
      return { jobFiles: { ...jobFiles, [jobId]: { ...file, ...added } } };
    });
  });
}

/**
 * Opens a ticket for a caller who has none, so somebody can ring them. Returns the number of the ticket
 * the call has now, or null when ringing them makes no sense.
 */
export function openTicket(shopId: ShopId, callId: string): string | null {
  const { calls, jobs } = getActivity(shopId);
  const call = calls.find(({ id }) => id === callId);
  if (!call) return null;
  if (call.job) return call.job.id;
  if (!canOpenTicket(call)) return null;
  const ticket = ticketFor(call, { shop: getShop(shopId), jobs, now: getDemoNow() });
  useDemo.setState(({ tickets }) => ({ tickets: [...tickets, ticket] }));
  return ticket.id;
}

/** The state without these calls, their jobs, and everything that was written down about them. */
function withoutRuns(state: DemoState, gone: readonly SimRecord[]) {
  const callIds = new Set(gone.map(({ call }) => call.id));
  const tickets = state.tickets.filter((ticket) => callIds.has(ticket.callId));
  const jobIds = new Set([
    ...gone.flatMap(({ job }) => (job ? [job.id] : [])),
    ...tickets.map(({ id }) => id),
  ]);
  return {
    ...withoutJobs(state, (jobId) => jobIds.has(jobId)),
    tickets: state.tickets.filter((ticket) => !tickets.includes(ticket)),
    runs: state.runs.filter((run) => !gone.includes(run)),
  };
}

/**
 * Adds a finished run to the log and the board. Running the same scenario again replaces its earlier
 * result, so rehearsing a demo never fills the board with copies.
 */
export function recordRun(record: SimRecord): void {
  useDemo.setState((state) => {
    const replaced = state.runs.filter((run) => isSameRun(run, record));
    // Edits were made to the earlier result, so they go with it.
    const rest = withoutRuns(state, [...replaced, record]);
    return { ...rest, runs: [...rest.runs, record] };
  });
}

/**
 * Takes a simulated call and its job off the log and the board. The simulator does this when the same
 * call starts again, so its ticket is not already on the board while the conversation plays.
 */
export function discardRun(callId: string): void {
  useDemo.setState((state) => {
    const gone = state.runs.filter((run) => run.call.id === callId);
    return gone.length === 0 ? state : withoutRuns(state, gone);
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

/** Clears simulated calls and everything done on the board. Settings and prospecting stay. */
export function resetActivity(): void {
  useDemo.setState({ jobPatches: {}, jobFiles: {}, tickets: [], runs: [] });
  setClock(null);
}

/** Back to the factory demo, keeping only the shop on screen and the prospect's name. */
export function resetDemo(): void {
  const { activeShopId, guest } = useDemo.getState();
  useDemo.setState({ ...initialState(), activeShopId, guest });
  setClock(null);
}
