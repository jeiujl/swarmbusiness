"use client";

import { create } from "zustand";
import {
  floorKey,
  floorLabel,
  placeOf,
  readFloor,
  type FloorDraft,
  type FloorKey,
} from "@/lib/floors";
import type { CategoryId, MarginRules, Tier } from "@/lib/types";

/**
 * Floors someone is trying out. Kept outside the screen, so following a quote
 * to see what is on it loses nothing, and gone when the tab closes.
 */

interface Session {
  draft: FloorDraft;
  /** Earlier drafts, for Undo. One for each floor worked on, not for each key pressed. */
  past: FloorDraft[];
  /** The category the chart is about. Null until someone picks one. */
  category: CategoryId | null;
  tier: Tier;
  /** The next change is a new step for Undo. */
  fresh: boolean;
}

const EMPTY: Session = { draft: {}, past: [], category: null, tier: "contract", fresh: true };

export const useFloorDraft = create<Session>(() => EMPTY);
const { getState: get, setState: set } = useFloorDraft;

/** Puts every floor back to the one that is saved. */
export const forgetFloorDraft = () => set({ draft: {}, past: [], fresh: true });

export const lookAt = (category: CategoryId, tier: Tier = get().tier) => set({ category, tier, fresh: true });

/** Replaces the draft, and keeps the one before. */
function step(draft: FloorDraft) {
  const { past, draft: before, fresh } = get();
  set({ draft, past: fresh ? [...past, before] : past, fresh: false });
}

export const typeFloor = (key: FloorKey, text: string) => step({ ...get().draft, [key]: text });

/** Leaves the floor the way it is saved. */
export function keepFloor(key: FloorKey) {
  const draft = { ...get().draft };
  if (!(key in draft)) return;
  delete draft[key];
  set({ fresh: true });
  step(draft);
}

/** Once someone is done typing: writes the number the usual way, and forgets it when it changes nothing. */
export function settleFloor(category: CategoryId, tier: Tier, rules: MarginRules) {
  const key = floorKey(category, tier);
  const { [key]: text, ...others } = get().draft;
  if (text === undefined) return;
  const read = readFloor(text, rules[category].target[tier]);
  if ("problem" in read) return;
  const same = read.value === rules[category].floor[tier];
  set({ draft: same ? others : { ...others, [key]: floorLabel(read.value) }, fresh: true });
}

/** Tries a whole set of floors at once. */
export function tryFloors(draft: FloorDraft) {
  set({ fresh: true });
  step(draft);
  set({ fresh: true });
}

export function undoFloor() {
  const { past, draft } = get();
  const before = past.at(-1);
  if (!before) return;
  // The chart goes to the floor that just moved, or there would be nothing to see.
  const moved = (Object.keys({ ...draft, ...before }) as FloorKey[]).find((key) => draft[key] !== before[key]);
  set({ draft: before, past: past.slice(0, -1), fresh: true, ...(moved ? placeOf(moved) : null) });
}
