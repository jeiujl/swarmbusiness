"use client";

import { useSyncExternalStore } from "react";
import type { DraftStatus, SkillId } from "@/lib/engine/types";
import { SEEDS } from "@/lib/fixtures";
import { PLACEHOLDER_START_DATE, blankWorkspace, initialState, workspaceFromSeed } from "./seed";
import type { CreatorWorkspace, StudioState } from "./types";

/**
 * All studio state lives in this browser tab and its localStorage. Nothing a
 * creator pastes is uploaded anywhere.
 */

const STORAGE_KEY = "creatoros13.studio.v1";
const SAVE_DELAY_MS = 250;

/** What the server renders. Frozen by never being handed to a mutation. */
const SERVER_STATE = initialState();

let state: StudioState = SERVER_STATE;
let hydrated = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function save() {
  if (!hydrated) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, SAVE_DELAY_MS);
}

/** Writes now. Called on a timer, and when the tab is hidden or closed. */
export function flush() {
  if (!hydrated) return;
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private windows and full disks refuse storage. The studio still works,
    // it just won't remember this session.
  }
}

function setState(next: StudioState) {
  if (next === state) return;
  state = next;
  emit();
  save();
}

/* ---------------------------- Loading ---------------------------------- */

/** The coming Monday, or today if today is one, in the reader's own time zone. */
export function comingMonday(today = new Date()): string {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  date.setDate(date.getDate() + ((8 - date.getDay()) % 7));
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Saved data may come from an older build, so every workspace is laid over a
 * complete one: missing fields get defaults and wrong types are dropped.
 */
function restoreWorkspace(id: string, saved: unknown): CreatorWorkspace | null {
  if (!isRecord(saved)) return null;
  const seed = SEEDS.find((item) => item.id === id);
  const base = seed ? workspaceFromSeed(seed) : blankWorkspace(id);
  const merged: Record<string, unknown> = { ...base };
  for (const [key, fallback] of Object.entries(base)) {
    const value = saved[key];
    if (value === undefined) continue;
    if (Array.isArray(fallback)) {
      if (Array.isArray(value)) merged[key] = value;
    } else if (isRecord(fallback)) {
      if (isRecord(value)) merged[key] = { ...fallback, ...value };
    } else if (fallback === null || value === null || typeof value === typeof fallback) {
      merged[key] = value;
    }
  }
  return { ...(merged as unknown as CreatorWorkspace), id, isDemo: Boolean(seed) };
}

function restore(raw: string | null): StudioState {
  const fresh = initialState();
  if (!raw) return fresh;
  try {
    const saved: unknown = JSON.parse(raw);
    if (!isRecord(saved) || saved.version !== 1 || !isRecord(saved.creators)) return fresh;

    const creators = { ...fresh.creators };
    for (const [id, value] of Object.entries(saved.creators)) {
      const workspace = restoreWorkspace(id, value);
      if (workspace) creators[id] = workspace;
    }
    const savedOrder = Array.isArray(saved.order) ? saved.order.filter((id): id is string => typeof id === "string") : [];
    const order = [...new Set([...savedOrder, ...Object.keys(creators)])].filter((id) => id in creators);
    const activeId = typeof saved.activeId === "string" && saved.activeId in creators ? saved.activeId : fresh.activeId;
    return { version: 1, activeId, order, creators };
  } catch {
    return fresh;
  }
}

/** Runs once, after the first render, so the server and browser HTML match. */
export function hydrate() {
  if (hydrated) return;
  hydrated = true;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage is blocked. Carry on with the demo data.
  }
  const loaded = restore(raw);
  const monday = comingMonday();
  const creators = Object.fromEntries(
    Object.entries(loaded.creators).map(([id, workspace]) => [
      id,
      workspace.calendar.startDate === PLACEHOLDER_START_DATE
        ? { ...workspace, calendar: { ...workspace.calendar, startDate: monday } }
        : workspace,
    ]),
  );
  state = { ...loaded, creators };
  emit();
}

/* ---------------------------- Reading ---------------------------------- */

export function getState(): StudioState {
  return state;
}

export function useStudioState(): StudioState {
  return useSyncExternalStore(subscribe, getState, () => SERVER_STATE);
}

export function useWorkspace(): CreatorWorkspace {
  const current = useStudioState();
  return current.creators[current.activeId]!;
}

/** False on the server and during the first render, true once saved work is loaded. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydrated,
    () => false,
  );
}

/* ---------------------------- Changing --------------------------------- */

/** Changes the active creator's workspace. Pass only the fields that change. */
export function updateWorkspace(
  change: Partial<CreatorWorkspace> | ((workspace: CreatorWorkspace) => Partial<CreatorWorkspace>),
) {
  const current = state.creators[state.activeId]!;
  const patch = typeof change === "function" ? change(current) : change;
  setState({
    ...state,
    creators: { ...state.creators, [current.id]: { ...current, ...patch } },
  });
}

export function setDraftStatus(draftId: string, status: DraftStatus) {
  updateWorkspace((workspace) => ({ statuses: { ...workspace.statuses, [draftId]: status } }));
}

/** Saves a hand edit, or forgets it when `text` is null. */
export function setDraftEdit(draftId: string, text: string | null) {
  updateWorkspace((workspace) => {
    const edits = { ...workspace.edits };
    if (text === null) delete edits[draftId];
    else edits[draftId] = text;
    return { edits };
  });
}

/** Remembers a fact the creator typed into a [slot], for every draft that needs it. */
export function setSlotValue(label: string, value: string) {
  updateWorkspace((workspace) => {
    const slotValues = { ...workspace.slotValues };
    const key = label.trim().toLowerCase();
    if (value.trim()) slotValues[key] = value;
    else delete slotValues[key];
    return { slotValues };
  });
}

/** "Give me another take." */
export function nextVariant(skill: SkillId) {
  updateWorkspace((workspace) => ({
    variants: { ...workspace.variants, [skill]: (workspace.variants[skill] ?? 0) + 1 },
  }));
}

/* ---------------------------- Creators --------------------------------- */

export function switchCreator(id: string) {
  if (id in state.creators) setState({ ...state, activeId: id });
}

/** Opens an empty workspace for the creator's own content and switches to it. */
export function addCreator(name = "", handle = ""): string {
  let number = 1;
  while (`own-${number}` in state.creators) number++;
  const id = `own-${number}`;
  setState({
    ...state,
    activeId: id,
    order: [...state.order, id],
    creators: { ...state.creators, [id]: blankWorkspace(id, name, handle) },
  });
  return id;
}

/** Deletes a creator's own workspace. Demo creators are reset instead. */
export function removeCreator(id: string) {
  const seed = SEEDS.find((item) => item.id === id);
  if (seed) {
    resetCreator(id);
    return;
  }
  const creators = { ...state.creators };
  delete creators[id];
  const order = state.order.filter((item) => item !== id);
  setState({ ...state, order, creators, activeId: state.activeId === id ? order[0]! : state.activeId });
}

/** Puts a demo creator back to how they shipped, or empties your own workspace. */
export function resetCreator(id = state.activeId) {
  const seed = SEEDS.find((item) => item.id === id);
  const current = state.creators[id];
  if (!current) return;
  const fresh = seed ? workspaceFromSeed(seed) : blankWorkspace(id, current.creator.name, current.creator.handle);
  fresh.calendar.startDate = comingMonday();
  setState({ ...state, creators: { ...state.creators, [id]: fresh } });
}

/** Swaps in a whole workspace, for undo and for importing a saved file. */
export function replaceWorkspace(workspace: CreatorWorkspace) {
  const order = state.order.includes(workspace.id) ? state.order : [...state.order, workspace.id];
  setState({
    ...state,
    order,
    activeId: workspace.id,
    creators: { ...state.creators, [workspace.id]: workspace },
  });
}
