"use client";

import { useEffect, type RefObject } from "react";

const REACHABLE = 'button:not([disabled]), a[href], input, textarea, [tabindex="0"]';

/**
 * Keyboard manners for something that opens over the thread: the focus goes in,
 * goes round, comes out on Escape and lands back where it was.
 */
export function useDialog(box: RefObject<HTMLElement | null>, onClose: () => void, { arrows = false } = {}) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const before = document.activeElement as HTMLElement | null;
    const all = () => [...el.querySelectorAll<HTMLElement>(REACHABLE)].filter((x) => x.tabIndex >= 0 || arrows);
    (el.querySelector<HTMLElement>("[data-first]") ?? all()[0] ?? el).focus({ preventScroll: true });

    const press = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      const stops = all();
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const to = arrows
        ? { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: stops.length - 1, Tab: at + (e.shiftKey ? -1 : 1) }[e.key]
        : e.key === "Tab"
          ? at + (e.shiftKey ? -1 : 1)
          : undefined;
      if (to === undefined || !stops.length) return;
      e.preventDefault();
      stops[(to + stops.length) % stops.length].focus({ preventScroll: true });
    };
    el.addEventListener("keydown", press);
    return () => {
      el.removeEventListener("keydown", press);
      // Not if the visitor has already moved on to something else.
      if (!document.activeElement || document.activeElement === document.body || el.contains(document.activeElement)) before?.focus({ preventScroll: true });
    };
  }, [box, onClose, arrows]);
}
