"use client";

import { useSyncExternalStore } from "react";

/** How much of the workbench the document takes, in percent. Remembered in this browser. */

const KEY = "orderdesk-split";
export const SPLIT = { min: 28, max: 62, standard: 42 };

const listeners = new Set<() => void>();
let width: number | null = null;

export const clampSplit = (value: number) => Math.max(SPLIT.min, Math.min(SPLIT.max, value));

function read(): number {
  if (width !== null) return width;
  try {
    const saved = Number(localStorage.getItem(KEY));
    width = saved ? clampSplit(saved) : SPLIT.standard;
  } catch {
    width = SPLIT.standard; // Storage is blocked. It lasts as long as the page does.
  }
  return width;
}

export function saveSplit(value: number) {
  width = Math.round(clampSplit(value) * 10) / 10;
  try {
    localStorage.setItem(KEY, String(width));
  } catch {
    // Same as above.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useSplit = (): number => useSyncExternalStore(subscribe, read, () => SPLIT.standard);
