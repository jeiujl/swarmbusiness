"use client";

import { useEffect, useState, type RefObject } from "react";
import { rowWindow, type RowWindow } from "./row-window";

/** Drawn before anything is measured: enough rows for a tall screen. */
const FIRST_DRAWING: RowWindow = { first: 0, end: 30, rowHeight: 48 };

/**
 * Which rows of a long list to draw while the page scrolls. The element behind `list` holds the
 * rows, each row carries `data-row`, and all rows have the same height.
 */
export function useRowWindow(list: RefObject<HTMLElement | null>, count: number): RowWindow {
  const [drawn, setDrawn] = useState(FIRST_DRAWING);

  useEffect(() => {
    function update() {
      const element = list.current;
      if (!element) return;
      const row = element.querySelector("[data-row]")?.getBoundingClientRect();
      const top = element.getBoundingClientRect().top;
      setDrawn((current) => {
        const next = rowWindow(top, window.innerHeight, row?.height || current.rowHeight, count);
        const same =
          next.first === current.first &&
          next.end === current.end &&
          next.rowHeight === current.rowHeight;
        return same ? current : next;
      });
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [list, count]);

  /* The list may have got shorter since the last measurement. */
  return { ...drawn, first: Math.min(drawn.first, count), end: Math.min(drawn.end, count) };
}
