"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/** Live media query. Returns `serverValue` during server render and hydration. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

export function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

/** True once the element has come into view. Attach the returned setter as the ref. */
export function useSeen<T extends Element>(margin = "0px 0px -12% 0px") {
  const [node, setNode] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!node || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, seen, margin]);

  return [setNode, seen] as const;
}

/** Follows the element in and out of view. Use it to pause clocks and other live work. */
export function useInView<T extends Element>(margin = "0px") {
  const [node, setNode] = useState<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[entries.length - 1].isIntersecting),
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, margin]);

  return [setNode, inView] as const;
}

interface SceneOptions {
  /** Progress is 0 when the element's top reaches this fraction of the viewport height. */
  enter?: number;
  /** Progress is 1 when the element's bottom reaches this fraction of the viewport height. */
  exit?: number;
  /** Progress to hold when the visitor prefers reduced motion. */
  restAt?: number;
  /** For anything CSS cannot do, such as counting a clock down. Runs inside the frame. */
  onProgress?: (progress: number) => void;
}

interface Scene {
  element: HTMLElement;
  enter: number;
  exit: number;
  near: boolean;
  last: number;
  report: (progress: number) => void;
}

const scenes = new Set<Scene>();
let frame = 0;

function runFrame() {
  frame = 0;
  const viewport = window.innerHeight;
  const next: Array<[Scene, number]> = [];
  for (const scene of scenes) {
    if (!scene.near) continue;
    const box = scene.element.getBoundingClientRect();
    const distance = viewport * (scene.enter - scene.exit) + box.height;
    const raw = distance > 0 ? (viewport * scene.enter - box.top) / distance : 1;
    next.push([scene, Math.min(1, Math.max(0, raw))]);
  }
  for (const [scene, progress] of next) {
    if (Math.abs(progress - scene.last) < 0.0005) continue;
    scene.last = progress;
    scene.report(progress);
  }
}

function requestFrame() {
  if (!frame) frame = requestAnimationFrame(runFrame);
}

/**
 * Ties an element to the scroll position. Writes `--p` (0 to 1) on the element, which CSS
 * reads for transforms and clips: `transform: scaleX(var(--p, 1))`.
 *
 * Always give `var(--p, 1)` a fallback of the finished state, so the page is complete
 * before hydration and without scripting. For a pinned scene use enter 0 and exit 1.
 */
export function useScrollScene<T extends HTMLElement>({
  enter = 0.95,
  exit = 0.55,
  restAt = 1,
  onProgress,
}: SceneOptions = {}) {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  const callback = useRef(onProgress);

  useEffect(() => {
    callback.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const report = (progress: number) => {
      element.style.setProperty("--p", progress.toFixed(4));
      callback.current?.(progress);
    };

    if (reduced) {
      report(restAt);
      return;
    }

    const scene: Scene = { element, enter, exit, near: true, last: -1, report };
    scenes.add(scene);
    if (scenes.size === 1) {
      window.addEventListener("scroll", requestFrame, { passive: true });
      window.addEventListener("resize", requestFrame);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        // One last frame on the way out settles the scene at 0 or 1.
        requestFrame();
        if (entry.isIntersecting) scene.near = true;
        else requestAnimationFrame(() => (scene.near = false));
      },
      { rootMargin: "25% 0px" },
    );
    observer.observe(element);
    requestFrame();

    return () => {
      observer.disconnect();
      scenes.delete(scene);
      if (scenes.size === 0) {
        window.removeEventListener("scroll", requestFrame);
        window.removeEventListener("resize", requestFrame);
      }
    };
  }, [enter, exit, restAt, reduced]);

  return ref;
}
