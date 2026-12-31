"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

/**
 * Draws only the rows on screen, so a list of ten thousand scrolls like one of
 * ten. All rows have to be equally high. How high is measured, because it may
 * change with the width. Rows carry aria-rowindex; the gaps around them do not.
 */

/** Rows drawn beyond the edges, and how many a scroll adds at a time. */
const SPARE = 12;
const STEP = 8;

const scrollerOf = (element: HTMLElement): HTMLElement => {
  for (let at = element.parentElement; at; at = at.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return document.documentElement;
};

const rowHeight = (body: HTMLElement) =>
  body.querySelector("[aria-rowindex]")?.getBoundingClientRect().height || 52;

/** How far the top of the visible part is below the top of the list. */
const scrolledPast = (body: HTMLElement, scroller: HTMLElement) =>
  scroller.getBoundingClientRect().top - body.getBoundingClientRect().top;

/** On paper every row is on show. The browser says so before it draws the pages. */
let printing = false;
const onPrint = (changed: () => void) => {
  const start = () => {
    printing = true;
    changed();
  };
  const stop = () => {
    printing = false;
    changed();
  };
  window.addEventListener("beforeprint", start);
  window.addEventListener("afterprint", stop);
  return () => {
    window.removeEventListener("beforeprint", start);
    window.removeEventListener("afterprint", stop);
  };
};

export interface VisibleRows {
  /** For the element that holds the rows. */
  ref: (body: HTMLElement | null) => void;
  from: number;
  to: number;
  /** Scrolls a row into view, for the keyboard. */
  reveal: (index: number) => void;
}

/** headerHeight is what sticks to the top and would cover a row. */
export function useVisibleRows(count: number, headerHeight = 0): VisibleRows {
  const [body, ref] = useState<HTMLElement | null>(null);

  const subscribe = useCallback(
    (changed: () => void) => {
      if (!body) return () => {};
      const scroller = scrollerOf(body);
      scroller.addEventListener("scroll", changed, { passive: true });
      const sizes = new ResizeObserver(changed);
      sizes.observe(scroller);
      sizes.observe(body);
      return () => {
        scroller.removeEventListener("scroll", changed);
        sizes.disconnect();
      };
    },
    [body],
  );

  const first = useSyncExternalStore(
    subscribe,
    () => {
      if (!body) return 0;
      const past = scrolledPast(body, scrollerOf(body)) / rowHeight(body);
      return Math.max(0, Math.floor((past - SPARE) / STEP) * STEP);
    },
    () => 0,
  );
  const shown = useSyncExternalStore(
    subscribe,
    () => {
      if (!body) return 24;
      return Math.ceil(scrollerOf(body).clientHeight / rowHeight(body) / STEP) * STEP + 2 * SPARE + STEP;
    },
    () => 24,
  );

  const isPrinting = useSyncExternalStore(onPrint, () => printing, () => false);

  const reveal = useCallback(
    (index: number) => {
      if (!body) return;
      const scroller = scrollerOf(body);
      const height = rowHeight(body);
      const top = index * height - scrolledPast(body, scroller);
      const under = top + height - scroller.clientHeight;
      if (top < headerHeight) scroller.scrollBy({ top: top - headerHeight });
      else if (under > 0) scroller.scrollBy({ top: under });
    },
    [body, headerHeight],
  );

  if (isPrinting) return { ref, from: 0, to: count, reveal };
  // A shorter list than before may end above the place the view was at.
  const from = Math.min(first, Math.max(0, count - 1));
  return { ref, from, to: Math.min(count, from + shown), reveal };
}
