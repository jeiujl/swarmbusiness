"use client";

import { create } from "zustand";
import { useUi } from "@/lib/store/ui";
import { BEATS, beatStartMs } from "./beats";

/*
 * STUB. Agent 5 owns this file. Other code only calls start(), stop() and toggle(),
 * and reads `useUi().presenting`.
 */
export interface PresentationState {
  beatIndex: number;
  running: boolean;
  /** Time already used, excluding the stretch since `resumedAt`. */
  bankedMs: number;
  /** performance.now() when the timer last started, or null while paused. */
  resumedAt: number | null;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  goTo: (index: number) => void;
}

export const usePresentation = create<PresentationState>()((set, get) => ({
  beatIndex: 0,
  running: false,
  bankedMs: 0,
  resumedAt: null,
  start: () => {
    useUi.getState().setPresenting(true);
    set({ beatIndex: 0, running: false, bankedMs: 0, resumedAt: null });
  },
  stop: () => {
    useUi.getState().setPresenting(false);
    set({ running: false, resumedAt: null });
  },
  toggle: () => (useUi.getState().presenting ? get().stop() : get().start()),
  goTo: (index) => {
    if (index < 0 || index >= BEATS.length) return;
    set({ beatIndex: index, bankedMs: beatStartMs(index) });
  },
}));
