import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";

/** A row as it stood when the drag began, measured on the page and not the window. */
interface Box {
  top: number;
  height: number;
}

export interface Drag {
  from: number;
  to: number;
  /** How far the row has been carried. */
  offset: number;
  height: number;
}

/** How near the edge of the window the page starts to scroll along, below the console and above the tabs. */
const EDGE_TOP = 130;
const EDGE_BOTTOM = 90;
const SCROLL_PX = 9;

/**
 * Reordering a list with a mouse or a finger. The row follows the pointer, the others make room, and
 * nothing is stored until it is let go. Escape puts it back. The list needs buttons that do the same,
 * because a drag is out of reach for a keyboard.
 *
 * Spread `handle` onto the grip of every row, with the row's index in `data-row`.
 */
export function useDragOrder(onMove: (from: number, to: number) => void) {
  const list = useRef<HTMLOListElement>(null);
  const start = useRef<{ from: number; clientY: number; scrollY: number; boxes: Box[] } | null>(
    null,
  );
  const pointerY = useRef(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragging = drag !== null;

  const follow = useCallback(() => {
    if (!start.current) return;
    const { from, boxes, clientY, scrollY } = start.current;
    const own = boxes[from];
    if (!own) return;
    const offset = pointerY.current - clientY + window.scrollY - scrollY;
    const middle = own.top + own.height / 2 + offset;
    const above = boxes.filter((box, index) => index !== from && box.top + box.height / 2 < middle);
    setDrag({ from, to: above.length, offset, height: own.height });
  }, []);

  const stop = useCallback(() => {
    start.current = null;
    setDrag(null);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") stop();
    };
    let frame = requestAnimationFrame(function scrollAlong() {
      const now = pointerY.current;
      // Picking up a row that happens to sit near an edge is not yet a reason to scroll.
      const from = start.current?.clientY ?? now;
      const up = now < from && now < EDGE_TOP;
      const down = now > from && now > document.documentElement.clientHeight - EDGE_BOTTOM;
      if (up || down) {
        window.scrollBy(0, up ? -SCROLL_PX : SCROLL_PX);
        follow();
      }
      frame = requestAnimationFrame(scrollAlong);
    });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dragging, follow, stop]);

  const handle = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const from = Number(event.currentTarget.dataset.row);
      const rows = list.current?.children ?? [];
      if (event.button !== 0 || !Number.isInteger(from) || rows.length < 2) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      pointerY.current = event.clientY;
      start.current = {
        from,
        clientY: event.clientY,
        scrollY: window.scrollY,
        boxes: Array.from(rows, (row) => {
          const { top, height } = row.getBoundingClientRect();
          return { top: top + window.scrollY, height };
        }),
      };
      follow();
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (!start.current) return;
      pointerY.current = event.clientY;
      follow();
    },
    onPointerUp: () => {
      if (start.current && drag && drag.to !== drag.from) onMove(drag.from, drag.to);
      stop();
    },
    onPointerCancel: stop,
  };

  return { list, drag, handle };
}

/** Carries the picked-up row along and moves the ones it passes out of the way. */
export function rowStyle(drag: Drag | null, index: number): CSSProperties | undefined {
  if (!drag) return undefined;
  const { from, to, offset, height } = drag;
  if (index === from) return { transform: `translateY(${offset}px)` };
  const shift = from < index && index <= to ? -height : to <= index && index < from ? height : 0;
  return { transform: `translateY(${shift}px)`, transition: "transform 150ms" };
}
