"use client";

import { usePathname, useRouter } from "next/navigation";
import { type RefObject, useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { usePresentation } from "@/lib/present";
import { currentTrack } from "@/lib/present/store";

function currentRoute(): string {
  return currentTrack().beats[usePresentation.getState().beatIndex].route;
}

/**
 * Keeps the page and the words together. The pitch opens the page of each beat,
 * and when the caller opens a page by hand the pitch follows them there, or waits.
 */
export function usePitchPage(focusHome: RefObject<HTMLElement | null>): void {
  const router = useRouter();
  const pathname = usePathname();
  const visit = usePresentation((state) => state.visit);
  const trackId = usePresentation((state) => state.trackId);
  const shown = useRef(pathname);
  /** Pages the pitch has asked for since it last had the right one, in order. */
  const asked = useRef<string[]>([]);

  useEffect(() => {
    for (const { route } of currentTrack().beats) router.prefetch(route);
  }, [router, trackId]);

  const openPage = (route: string) => {
    asked.current.push(route);
    router.push(route);
  };

  const onVisit = useEffectEvent(() => {
    const route = currentRoute();
    if (pathname === route) window.scrollTo(0, 0);
    else openPage(route);
  });
  useEffect(() => onVisit(), [visit]);

  const onArrive = useEffectEvent(() => {
    if (pathname === shown.current) return;
    shown.current = pathname;
    const route = currentRoute();
    if (pathname !== route && asked.current.includes(pathname)) {
      // Keys were pressed faster than pages open. The pitch has already moved on from this one.
      if (asked.current.at(-1) !== route) openPage(route);
      return;
    }
    asked.current = [];
    if (pathname !== route) {
      usePresentation.getState().follow(pathname);
    } else if (document.activeElement?.matches("main :is(input, textarea)")) {
      // A field that takes the focus by itself would swallow every key of the pitch.
      focusHome.current?.focus({ preventScroll: true });
    }
  });
  useEffect(() => onArrive(), [pathname]);
}

/** Tells the page how much of the screen the bar covers, so nothing ends up behind it. */
export function useDockHeight(bar: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const node = bar.current;
    if (!node) return;
    const { style } = document.documentElement;
    const measure = () => {
      style.setProperty("--presenter-h", `${node.getBoundingClientRect().height}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      style.removeProperty("--presenter-h");
    };
  }, [bar]);
}
