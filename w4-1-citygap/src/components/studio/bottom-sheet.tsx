"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/components/ui";
import { nearestLevel, SHEET_LEVELS, type SheetHeights, type SheetLevel } from "./sheet-levels";
import { usePanelFocus } from "./use-panel-focus";

/** Movement in pixels before a press on the sheet becomes a drag. */
const DRAG_FROM = 6;
/** How far a flick carries on, in milliseconds of its speed. */
const FLICK_MS = 140;

interface Drag {
  y: number;
  height: number;
  moving: boolean;
  lastY: number;
  lastTime: number;
  /** Pixels per millisecond, upwards. */
  speed: number;
}

/** The panel on a phone. It rises over the map to three heights, by dragging or with its button. */
export function BottomSheet({
  level,
  onLevel,
  heights,
  contentKey,
  children,
}: {
  level: SheetLevel;
  onLevel: (level: SheetLevel) => void;
  heights: SheetHeights;
  contentKey: string;
  children: ReactNode;
}) {
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const content = usePanelFocus(contentKey);

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    dragged.current = false;
    drag.current = {
      y: event.clientY,
      height: sheet.current!.offsetHeight,
      moving: false,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      speed: 0,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    if (!current) return;
    const up = current.y - event.clientY;
    if (!current.moving) {
      if (Math.abs(up) < DRAG_FROM) return;
      current.moving = true;
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      sheet.current!.style.transition = "none";
    }
    const elapsed = event.timeStamp - current.lastTime;
    if (elapsed > 0) current.speed = (current.lastY - event.clientY) / elapsed;
    current.lastY = event.clientY;
    current.lastTime = event.timeStamp;
    const height = Math.min(heights.full, Math.max(heights.peek, current.height + up));
    sheet.current!.style.height = `${height}px`;
  }

  function onPointerEnd() {
    const current = drag.current;
    drag.current = null;
    if (!current?.moving) return;
    const { style, offsetHeight } = sheet.current!;
    const next = nearestLevel(heights, offsetHeight + current.speed * FLICK_MS);
    style.removeProperty("transition");
    style.height = `${heights[next]}px`;
    onLevel(next);
  }

  const dragHandlers = {
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
  };
  const top = level === "full";
  const step = (by: number) =>
    onLevel(SHEET_LEVELS[Math.min(2, Math.max(0, SHEET_LEVELS.indexOf(level) + by))] ?? level);

  return (
    <aside
      ref={sheet}
      aria-label="Details"
      style={{ height: heights[level] }}
      className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-md border-t border-rule-strong bg-paper shadow-lift transition-[height] duration-250 ease-out"
    >
      <button
        type="button"
        aria-label={top ? "Make the panel smaller" : "Make the panel larger"}
        aria-expanded={level !== "peek"}
        onClick={() => {
          if (!dragged.current) onLevel(top ? "peek" : level === "peek" ? "half" : "full");
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp") step(1);
          else if (event.key === "ArrowDown") step(-1);
          else return;
          event.preventDefault();
        }}
        {...dragHandlers}
        className="relative flex h-5 w-full shrink-0 touch-none items-center justify-center after:absolute after:inset-x-0 after:-top-3 after:-bottom-3 focus-visible:-outline-offset-2"
      >
        <span className="h-1 w-9 rounded-full bg-rule-strong forced-colors:bg-[CanvasText]" />
      </button>
      <div
        ref={content}
        key={contentKey}
        tabIndex={-1}
        {...(level === "peek" ? dragHandlers : undefined)}
        className={cn(
          "scroll-quiet @container relative min-h-0 flex-1 overscroll-contain focus-visible:-outline-offset-2",
          level === "peek" ? "touch-none overflow-hidden" : "overflow-y-auto",
        )}
      >
        {children}
      </div>
    </aside>
  );
}
