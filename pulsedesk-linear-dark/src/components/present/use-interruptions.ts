"use client";

import { useEffect } from "react";
import { usePresentation } from "@/lib/present";

const CONTROLS =
  "input, textarea, select, [contenteditable='true'], [role='slider'], [role='spinbutton']";
/** Further than a hand moves during an ordinary click. */
const DRAG_PX = 6;

/**
 * Stops the clock as soon as the caller types, moves a slider or drags something
 * on the page, so it cannot change under their hands.
 */
export function useInterruptions(): void {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const interrupt = () => usePresentation.getState().interrupt("using-page");
    const isControl = ({ target }: Event) =>
      target instanceof Element && target.closest(CONTROLS) !== null;
    let pressedAt: { x: number; y: number } | null = null;

    main.addEventListener(
      "pointerdown",
      (event) => {
        if (isControl(event)) interrupt();
        // On a touch screen the same movement scrolls the page.
        else if (event.pointerType !== "touch") pressedAt = { x: event.clientX, y: event.clientY };
      },
      { signal },
    );
    window.addEventListener(
      "pointermove",
      (event) => {
        if (!pressedAt) return;
        if (Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) < DRAG_PX) return;
        pressedAt = null;
        interrupt();
      },
      { signal },
    );
    window.addEventListener("pointerup", () => (pressedAt = null), { signal });
    main.addEventListener("input", interrupt, { signal });
    main.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Tab" && isControl(event)) interrupt();
      },
      { signal },
    );
    return () => listeners.abort();
  }, []);
}
