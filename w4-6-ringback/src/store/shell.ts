"use client";

import { create } from "zustand";

/** The windows that open over any screen. One at a time. */
export type ShellWindow = "palette" | "shortcuts" | "guest";

export const PITCH_MODES = ["cold_call", "investor"] as const;
/** Who the demo is being shown to while pitch mode is on. */
export type PitchMode = (typeof PITCH_MODES)[number];

interface ShellState {
  open: ShellWindow | null;
  /** Null while pitch mode is off. */
  pitch: PitchMode | null;
}

/**
 * What is open around the screens. Kept out of the demo's store because none of it should come back
 * after a reload.
 */
const useShell = create<ShellState>()(() => ({ open: null, pitch: null }));

export function useOpenWindow(): ShellWindow | null {
  return useShell((state) => state.open);
}

export function usePitch(): PitchMode | null {
  return useShell((state) => state.pitch);
}

/** Opens a window over the screen. Whatever else was open closes. */
export function openWindow(name: ShellWindow): void {
  useShell.setState({ open: name });
}

export function closeWindow(): void {
  useShell.setState({ open: null });
}

/** Null leaves pitch mode. */
export function setPitch(pitch: PitchMode | null): void {
  useShell.setState({ pitch });
}
