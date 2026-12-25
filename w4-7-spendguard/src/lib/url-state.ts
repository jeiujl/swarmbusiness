"use client";

import { useSyncExternalStore } from "react";

/**
 * What is selected, open or filtered lives in the address, so a link reproduces a screen and Back does what people
 * expect. The browser announces Back and Forward but not `pushState`, so changes made here announce themselves.
 */
const CHANGED = "spendguard:url";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Makes every `useUrlParam` read the address again. */
export function announceUrlChange(): void {
  window.dispatchEvent(new Event(CHANGED));
}

/** For event handlers. Components use `useUrlParam`. */
export function readUrlParam(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * One search parameter, or null. The server render and the first client render see none, and the value follows right
 * after hydration. Next's `useSearchParams` would leave everything around it out of the static HTML.
 */
export function useUrlParam(name: string): string | null {
  return useSyncExternalStore(subscribe, () => readUrlParam(name), () => null);
}

export interface UrlChangeOptions {
  /**
   * `push` for something a person opened, so that Back closes it. `replace` for filters and sorting, which nobody wants
   * to step back through one by one.
   */
  how: "push" | "replace";
  /** Kept with the history entry, and readable from `window.history.state`. */
  state?: Record<string, unknown>;
}

/** Sets search parameters without loading anything. Null or an empty string removes one, and the others stay. */
export function setUrlParams(changes: Record<string, string | null>, { how, state = {} }: UrlChangeOptions): void {
  const params = new URLSearchParams(window.location.search);
  for (const [name, value] of Object.entries(changes)) {
    if (value) params.set(name, value);
    else params.delete(name);
  }
  const { pathname, search, hash } = window.location;
  const query = params.size > 0 ? `?${params}` : "";
  if (query === search) return;
  if (how === "push") window.history.pushState(state, "", `${pathname}${query}${hash}`);
  else window.history.replaceState({ ...window.history.state, ...state }, "", `${pathname}${query}${hash}`);
  announceUrlChange();
}
