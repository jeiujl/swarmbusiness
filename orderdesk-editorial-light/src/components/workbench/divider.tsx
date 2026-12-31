"use client";

import type { KeyboardEvent, PointerEvent } from "react";
import { clampSplit, saveSplit, SPLIT, useSplit } from "./split";

/** Percent moved by one press of an arrow key. */
const STEP = 2;

/**
 * Drag it, move it with the arrow keys, or double-click it to put it back.
 * Sits in the source column of the workbench grid, on its right edge.
 */
export function Divider() {
  const split = useSplit();

  /** While it is dragged only the style changes; the width is saved when it is let go. */
  const splitAt = (event: PointerEvent<HTMLElement>) => {
    const frame = event.currentTarget.parentElement!;
    const { left, width } = frame.getBoundingClientRect();
    const value = clampSplit(((event.clientX - left) / width) * 100);
    frame.style.setProperty("--split", `${value}%`);
    return value;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const to = {
      ArrowLeft: split - STEP,
      ArrowRight: split + STEP,
      Home: SPLIT.min,
      End: SPLIT.max,
      Enter: SPLIT.standard,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    saveSplit(to);
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Width of the document"
      aria-valuemin={SPLIT.min}
      aria-valuemax={SPLIT.max}
      aria-valuenow={Math.round(split)}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onDoubleClick={() => saveSplit(SPLIT.standard)}
      onPointerDown={(event) => {
        if (event.button === 0) event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) splitAt(event);
      }}
      onLostPointerCapture={(event) => saveSplit(splitAt(event))}
      className="group/divider z-3 hidden print:hidden w-3 translate-x-1/2 cursor-col-resize touch-none justify-self-end outline-offset-0 select-none [grid-area:source] lg:block"
    >
      <span className="mx-auto block h-full w-px bg-line transition-colors group-hover/divider:w-0.5 group-hover/divider:bg-line-2 group-active/divider:w-0.5 group-active/divider:bg-edge" />
    </div>
  );
}
