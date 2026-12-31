"use client";

import { useEffect, useRef } from "react";

/**
 * Calls back when someone turns to another line. A click counts once it is over:
 * what closes here moves the lines below, away from under the pointer.
 */
export function useMovedOn(lineId: string, onMoved: () => void) {
  const latest = useRef(onMoved);
  useEffect(() => {
    latest.current = onMoved;
  });
  useEffect(() => {
    let pressed = false;
    const listening = new AbortController();
    const listen = (type: string, run: (event: Event) => void) =>
      window.addEventListener(type, run, { capture: true, signal: listening.signal });
    const look = ({ target }: Event) => {
      const row = target instanceof Element ? target.closest<HTMLElement>("[data-line-row]") : null;
      if (row && row.dataset.lineRow !== lineId) latest.current();
    };
    listen("pointerdown", () => (pressed = true));
    listen("pointerup", () => (pressed = false));
    listen("pointercancel", () => (pressed = false));
    listen("click", look);
    listen("focusin", (event) => {
      if (!pressed) look(event);
    });
    return () => listening.abort();
  }, [lineId]);
}
