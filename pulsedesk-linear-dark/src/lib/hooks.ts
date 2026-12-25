"use client";

import { useCallback, useSyncExternalStore } from "react";

/* One clock for the whole app, so two "4m ago" labels never disagree. */
const TICK_MS = 10_000;
let currentNow = Date.now();
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function subscribeToClock(listener: () => void): () => void {
  listeners.add(listener);
  if (!timer) {
    currentNow = Date.now();
    timer = setInterval(() => {
      currentNow = Date.now();
      listeners.forEach((notify) => notify());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Current time, refreshed every ten seconds. For relative labels, not for animation. */
export function useNow(): number {
  return useSyncExternalStore(
    subscribeToClock,
    () => currentNow,
    () => currentNow,
  );
}

export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

const noop = () => () => {};

export function useIsMac(): boolean {
  return useSyncExternalStore(
    noop,
    () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent),
    () => true,
  );
}
