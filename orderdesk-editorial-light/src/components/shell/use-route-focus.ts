"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * After a change of page, puts the reader at the top of the new one: scrolled to
 * the start, or back to where they were when they return, with focus on the page
 * instead of on a link that is gone. The page scrolls inside main, so the
 * browser does neither by itself. Put the returned ref on main.
 */
export function useRouteFocus() {
  const main = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const shown = useRef(pathname);
  const read = useRef(pathname);
  const goingBack = useRef(false);
  const scrolledTo = useRef(new Map<string, number>());

  useEffect(() => {
    const box = main.current!;
    const onPop = () => (goingBack.current = true);
    const onScroll = () => scrolledTo.current.set(window.location.pathname, box.scrollTop);
    window.addEventListener("popstate", onPop);
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("popstate", onPop);
      box.removeEventListener("scroll", onScroll);
    };
  }, []);

  // In the same step that puts the new page there. One step later, whoever has already
  // brought something on it into view, as the pitch does, would find the page at the top again.
  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    main.current!.scrollTo({ top: goingBack.current ? (scrolledTo.current.get(pathname) ?? 0) : 0 });
    goingBack.current = false;
  }, [pathname]);

  useEffect(() => {
    if (read.current === pathname) return;
    read.current = pathname;
    const box = main.current!;

    // Leave focus alone when the new page took it, or when someone is presenting.
    const at = document.activeElement;
    if (at && at !== document.body && (box.contains(at) || at.closest('[aria-label="Presenter"]'))) return;
    box.focus({ preventScroll: true });
  }, [pathname]);

  return main;
}
