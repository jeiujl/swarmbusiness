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
interface Press extends Spot {
  at: number;
}

let before: Press | null = null;
let last: Press | null = null;

if (typeof window !== "undefined") {
  window.addEventListener(
    "click",
    ({ detail, clientX: x, clientY: y }) => {
      if (detail === 0) return;
      before = last;
      last = { x, y, at: performance.now() };
    },
    true,
  );
}

/** A click on the same spot, made while what is there now was not there yet. */
const wasThere = (click: Press | null, { x, y }: Spot, since: number) =>
  click !== null && click.at <= since && Math.hypot(x - click.x, y - click.y) < SAME_SPOT_PX;

/** Goes on the element around what is new. shown says what stands there now, so it counts again when that changes. */
export function useSettling(shown: unknown = null) {
  const since = useRef(-Infinity);
  useEffect(() => {
    since.current = performance.now();
  }, [shown]);
  const isSecond = ({ detail, clientX: x, clientY: y }: MouseEvent, first: Press | null) => {
    const isKey = detail === 0;
    if (isKey || performance.now() - since.current > SETTLE_MS) return false;
    return wasThere(first, { x, y }, since.current);
  };
  return {
    // Pressing alone already takes the focus along. The click itself is not on record yet.
    onMouseDownCapture: (event: MouseEvent) => {
      if (isSecond(event, last)) event.preventDefault();
    },
    onClickCapture: (event: MouseEvent) => {
      if (!isSecond(event, before)) return;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
