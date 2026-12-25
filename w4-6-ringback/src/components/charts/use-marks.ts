"use client";

import { useEffect, useRef, useState } from "react";
import type { FocusEvent, KeyboardEvent, MouseEvent, PointerEvent } from "react";

export interface MarksOptions {
  /** How the plot is divided. A column chart has one row. */
  columns: number;
  rows?: number;
  /** Where Tab lands first. Usually the newest or the largest mark. */
  start?: number;
}

const ARROWS: Record<string, readonly [columns: number, rows: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * Hover, touch and keyboard for a plot cut into equal marks, numbered left to right and top to bottom.
 *
 * The plot is one stop for the Tab key and the arrow keys move inside it. A mouse or a finger picks
 * whatever it is over, however thin that is, so a month of days works under a thumb. A tap only looks:
 * following a link needs a second, larger target, which is up to the chart.
 */
export function useMarks({ columns, rows = 1, start = 0 }: MarksOptions) {
  const [looking, setLooking] = useState<number | null>(null);
  const [stop, setStop] = useState<number | null>(null);
  const [touched, setTouched] = useState(false);
  const elements = useRef(new Map<number, HTMLElement>());
  const plotRef = useRef<HTMLElement | null>(null);
  const tapped = useRef(false);

  // The number of marks changes with the period, and an old choice may be past the end of the new one.
  const count = columns * rows;
  const active = looking !== null && looking < count ? looking : null;
  const tabStop = Math.min(stop ?? start, Math.max(0, count - 1));

  const under = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const cell = (at: number, size: number, parts: number) =>
      Math.max(0, Math.min(parts - 1, Math.floor((at / Math.max(1, size)) * parts)));
    const column = cell(event.clientX - box.left, box.width, columns);
    return cell(event.clientY - box.top, box.height, rows) * columns + column;
  };

  const look = (event: PointerEvent<HTMLElement>) => {
    plotRef.current = event.currentTarget;
    setTouched(event.pointerType === "touch");
    setLooking(under(event));
  };

  // A finger leaves the glass the moment it lifts, so what it picked stays until it taps elsewhere.
  useEffect(() => {
    if (!touched || active === null) return;
    const elsewhere = (event: Event) => {
      if (!plotRef.current?.contains(event.target as Node)) setLooking(null);
    };
    document.addEventListener("pointerdown", elsewhere);
    return () => document.removeEventListener("pointerdown", elsewhere);
  }, [touched, active]);

  return {
    /** The mark being looked at. */
    active,
    /** It was picked with a finger. */
    touched,
    /** The element of a mark, for a tooltip to point at. */
    elementOf: (index: number) => elements.current.get(index) ?? null,
    /** For the element that is exactly as large as the plot. */
    plotProps: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        tapped.current = event.pointerType === "touch";
        look(event);
      },
      onPointerMove: look,
      onPointerLeave: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === "touch") return;
        const focused = event.currentTarget.querySelector(":focus-visible");
        const kept = [...elements.current].find(([, element]) => element === focused);
        setLooking(kept ? kept[0] : null);
      },
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (!tapped.current) return;
        tapped.current = false;
        event.preventDefault();
      },
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setLooking(null);
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "Escape") return setLooking(null);
        const now = active ?? tabStop;
        const [column, row] = [now % columns, Math.floor(now / columns)];
        const arrow = ARROWS[event.key];
        let next: number;
        if (event.key === "Home") next = row * columns;
        else if (event.key === "End") next = row * columns + columns - 1;
        else if (arrow && (arrow[0] !== 0 || rows > 1)) {
          const to = [column + arrow[0], row + arrow[1]] as const;
          if (to[0] < 0 || to[0] >= columns || to[1] < 0 || to[1] >= rows) next = now;
          else next = to[1] * columns + to[0];
        } else return;
        event.preventDefault();
        elements.current.get(next)?.focus();
      },
    },
    /** For the element of mark `index`, which has to be focusable. */
    markProps: (index: number) => ({
      ref: (element: HTMLElement | null) => {
        if (element) elements.current.set(index, element);
        else elements.current.delete(index);
      },
      tabIndex: index === tabStop ? 0 : -1,
      onFocus: () => {
        setStop(index);
        setLooking(index);
      },
    }),
  };
}
