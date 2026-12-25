"use client";

import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from "react";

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

interface ElementSize {
  width: number;
  /** Root font size in px. It grows in presentation mode, so drawings can grow with it. */
  rem: number;
  /** Device pixels per CSS pixel. */
  dpr: number;
}

const UNMEASURED: ElementSize = { width: 0, rem: 16, dpr: 1 };

/** Size of an element for drawings that need whole pixels. `width` is 0 until it is on screen. */
export function useElementSize(ref: RefObject<HTMLElement | null>): ElementSize {
  const [size, setSize] = useState(UNMEASURED);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const dpr = window.devicePixelRatio || 1;
      setSize((last) =>
        last.width === width && last.rem === rem && last.dpr === dpr ? last : { width, rem, dpr },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
