"use client";

import { create } from "zustand";

/** Open/closed state that several features share. Never persisted. */
interface UiState {
  paletteOpen: boolean;
  shortcutsOpen: boolean;
  /** "Personalise for this call" dialog. */
  personalizeOpen: boolean;
  /** True in presentation mode: the shell hides its chrome. */
  presenting: boolean;
  setPaletteOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setPersonalizeOpen: (open: boolean) => void;
  setPresenting: (presenting: boolean) => void;
}

export const useUi = create<UiState>()((set) => ({
  paletteOpen: false,
  shortcutsOpen: false,
  personalizeOpen: false,
  presenting: false,
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  setPersonalizeOpen: (personalizeOpen) => set({ personalizeOpen }),
  setPresenting: (presenting) => {
    if (presenting) document.documentElement.dataset.presenting = "true";
    else delete document.documentElement.dataset.presenting;
    set({ presenting });
  },
}));
