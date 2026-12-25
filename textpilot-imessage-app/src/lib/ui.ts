import { create } from "zustand";

/* Page-wide layers that aren't part of the conversation. */

export type PitchKind = "investor" | "call";

type UiState = {
  palette: boolean;
  /** The list of keyboard shortcuts. */
  shortcuts: boolean;
  /** Pitch mode, when it's on. */
  pitch: PitchKind | null;
  setPalette: (open: boolean) => void;
  setShortcuts: (open: boolean) => void;
  setPitch: (kind: PitchKind | null) => void;
};

export const useUi = create<UiState>()((set) => ({
  palette: false,
  shortcuts: false,
  pitch: null,
  setPalette: (palette) => set({ palette }),
  setShortcuts: (shortcuts) => set({ shortcuts }),
  setPitch: (pitch) => set({ pitch }),
}));

/** The same, outside React. */
export const ui = () => useUi.getState();
