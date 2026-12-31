"use client";

import { useLayoutEffect, useRef } from "react";

/** In px. Smaller than that nobody reads it, so the words break instead. */
const SMALLEST = 8.5;

/**
 * Columns cannot wrap like a sentence does, so they are drawn smaller until the
 * last one is on the paper, the way a page is fitted to its window. Everything
 * in there has to be sized in em. Where it would get too small, data-tight says
 * that its words may break. No content, nothing to fit.
 */
export function useFitted<T extends HTMLElement>(content: unknown) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || content === null) return;
    let width = 0;

    const fit = () => {
      width = box.clientWidth;
      box.style.fontSize = "";
      delete box.dataset.tight;
      if (box.scrollWidth <= width) return;
      const drawn = parseFloat(getComputedStyle(box).fontSize);
      // The first try is right but for the rounding of single letters.
      for (let size = Math.floor((10 * drawn * width) / box.scrollWidth) / 10; size >= SMALLEST; size -= 0.1) {
        box.style.fontSize = `${size}px`;
        if (box.scrollWidth <= width) return;
      }
      box.style.fontSize = `${SMALLEST}px`;
      box.dataset.tight = "";
    };

    fit();
    const observer = new ResizeObserver(() => {
      if (box.clientWidth !== width) fit();
    });
    observer.observe(box);
    // Their typeface can arrive after the page, and is not as wide as the one before it.
    let isHere = true;
    void document.fonts.ready.then(() => isHere && fit());
    return () => {
      isHere = false;
      observer.disconnect();
    };
  }, [content]);
  return ref;
}
