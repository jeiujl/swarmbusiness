"use client";

import { useEffect, useId, useRef, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import { follow, type Placement } from "./anchor";
import { Kbd } from "./kbd";

const HOVER_DELAY_MS = 350;

/**
 * Where a button with a tooltip was last pressed. Another one may stand there now,
 * and words over it would cover what came of the press, so it has to be come back to.
 */
let pressed: { x: number; y: number } | null = null;

const isWherePressed = ({ clientX, clientY }: PointerEvent) =>
  pressed !== null && Math.hypot(clientX - pressed.x, clientY - pressed.y) < 24;

/**
 * A few words about the one element inside it, on hover and on keyboard focus.
 * Never the only place something is said: fingers do not hover.
 */
export function Tooltip({
  text,
  keys,
  side = "top",
  children,
}: {
  text: ReactNode;
  /** Shortcut shown after the words: "mod+k". */
  keys?: string;
  side?: Placement["side"];
  children: ReactNode;
}) {
  const id = useId();
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef(0);
  const stop = useRef<(() => void) | null>(null);

  const hide = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    stop.current?.();
    stop.current = null;
    if (tip.current?.matches(":popover-open")) tip.current.hidePopover();
  };

  const show = (anchor: Element | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      const box = tip.current;
      if (!box?.isConnected || !anchor?.isConnected || stop.current) return;
      // An icon button is already named by these words; saying them twice helps nobody.
      if (!anchor.hasAttribute("aria-label")) anchor.setAttribute("aria-describedby", id);
      box.showPopover();
      stop.current = follow(anchor, box, { side, align: "center" });
    }, delay);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      stop.current?.();
    },
    [],
  );

  return (
    <span
      className="contents"
      // Moved, not entered: what slides under a pointer at rest has not been pointed at.
      onPointerMove={(event) => {
        if (event.pointerType === "touch" || event.buttons !== 0 || timer.current || stop.current || isWherePressed(event)) return;
        show(event.currentTarget.firstElementChild, HOVER_DELAY_MS);
      }}
      onPointerLeave={() => {
        pressed = null;
        hide();
      }}
      onPointerDown={(event) => {
        pressed = { x: event.clientX, y: event.clientY };
        hide();
      }}
      onFocus={(event: FocusEvent<HTMLSpanElement>) => {
        if (event.target.matches(":focus-visible")) show(event.currentTarget.firstElementChild, 0);
      }}
      onBlur={hide}
      onKeyDown={(event) => {
        if (event.key === "Escape") hide();
      }}
    >
      {children}
      <span
        ref={tip}
        id={id}
        role="tooltip"
        popover="manual"
        className="pointer-events-none fixed m-0 max-w-64 rounded-control bg-ink px-2 py-1 text-small font-normal whitespace-normal text-paper"
      >
        <span className="flex items-center gap-2">
          {text}
          {keys ? <Kbd keys={keys} /> : null}
        </span>
      </span>
    </span>
  );
}
