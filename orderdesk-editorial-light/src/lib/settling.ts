"use client";

import { useEffect, useRef, type MouseEvent } from "react";

/**
 * A control that has just taken the place of another gets the second click of a
 * double click that was meant for the one before. For a moment after it arrived
 * it lets a click on that same spot go by. Keys are never held up, and neither
 * is a click somewhere else: nobody hits a new target twice by accident.
 */

const SETTLE_MS = 400;
/** Further than a hand shakes between two clicks. */
const SAME_SPOT_PX = 24;

interface Spot {
  x: number;
  y: number;
}

let before: Spot | null = null;
let last: Spot | null = null;

if (typeof window !== "undefined") {
  window.addEventListener(
    "click",
    ({ detail, clientX: x, clientY: y }) => {
      if (detail === 0) return;
      before = last;
      last = { x, y };
    },
    true,
  );
}

const isSameSpot = ({ x, y }: Spot) => before !== null && Math.hypot(x - before.x, y - before.y) < SAME_SPOT_PX;

/** Goes on the element around what is new. shown says what stands there now, so it counts again when that changes. */
export function useSettling(shown: unknown = null) {
  const since = useRef(-Infinity);
  useEffect(() => {
    since.current = performance.now();
  }, [shown]);
  return {
    onClickCapture: (event: MouseEvent) => {
      const isKey = event.detail === 0;
      if (isKey || performance.now() - since.current > SETTLE_MS || !isSameSpot({ x: event.clientX, y: event.clientY })) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
