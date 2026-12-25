"use client";

import { type HotkeyMap, useHotkeys } from "@/lib/hotkeys";
import { usePresentation } from "@/lib/present";
import { useNotesWindow } from "@/lib/present/notes-host";
import { usePitchKeys } from "./use-pitch-keys";

export function toggleWords(): void {
  if (useNotesWindow.getState().isOpen) return;
  const { wordsHidden, setWordsHidden } = usePresentation.getState();
  setWordsHidden(!wordsHidden);
}

const KEYS: HotkeyMap = {
  space: () => usePresentation.getState().playPause(),
  arrowright: () => usePresentation.getState().next(),
  arrowleft: () => usePresentation.getState().previous(),
  // What a handheld clicker sends.
  pagedown: () => usePresentation.getState().next(),
  pageup: () => usePresentation.getState().previous(),
  m: () => usePresentation.getState().run(),
  n: toggleWords,
  r: () => usePresentation.getState().restart(),
  escape: () => usePresentation.getState().stop(),
};

const HELP = {
  group: "Presenting",
  labels: {
    space: "Start or pause",
    arrowright: "Next part",
    arrowleft: "Part before",
    n: "Hide or show the words",
    r: "Start again",
    escape: "Stop presenting",
  },
};

export function usePresenterKeys(): void {
  usePitchKeys(KEYS);
  // Lists them under "?". The listener above gets to them first.
  useHotkeys(KEYS, HELP);
}
