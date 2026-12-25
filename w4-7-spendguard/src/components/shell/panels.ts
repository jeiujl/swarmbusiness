"use client";

import { useSyncExternalStore } from "react";
import { PANELS_KEY } from "./panels-script";

/** The surface data sits on. The frame around it is graphite either way. */
export type Panels = "graphite" | "light";

const listeners = new Set<() => void>();

function show(panels: Panels) {
  document.documentElement.dataset.panels = panels;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PANELS_KEY) show(event.newValue === "light" ? "light" : "graphite");
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setPanels(panels: Panels) {
  try {
    localStorage.setItem(PANELS_KEY, panels);
  } catch {
    // Storage can be blocked. The setting still holds until the page is closed.
  }
  show(panels);
}

export function usePanels(): Panels {
  return useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.panels === "light" ? "light" : "graphite"),
    () => "graphite",
  );
}
