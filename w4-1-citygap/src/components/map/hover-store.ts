"use client";

import { create } from "zustand";
import type { RampStep } from "./choropleth";

export type HoverTarget =
  | { kind: "neighborhood"; id: string }
  | { kind: "vacancy"; id: string }
  | { kind: "business"; id: string };

interface HoverState {
  /** What the pointer is over, on the map or in a list that points at the map. */
  target: HoverTarget | null;
  /** The pointer is on the map itself, so the tooltip can stand beside it. */
  onMap: boolean;
  /** The legend row the pointer is over. */
  legend: RampStep | "full" | null;
  setTarget: (target: HoverTarget | null, onMap?: boolean) => void;
  setLegend: (legend: RampStep | "full" | null) => void;
}

/** Kept apart from the saved UI state, because it changes with every move of the pointer. */
export const useHoverStore = create<HoverState>((set, get) => ({
  target: null,
  onMap: false,
  legend: null,
  setTarget: (target, onMap = false) => {
    const current = get().target;
    if (current?.kind !== target?.kind || current?.id !== target?.id) set({ target, onMap });
  },
  setLegend: (legend) => set({ legend }),
}));
