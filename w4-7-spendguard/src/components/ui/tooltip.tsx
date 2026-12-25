"use client";

import { cloneElement, type FocusEvent, type ReactElement, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { Align, Side } from "./place-popover";
import { useAnchoredPopover } from "./use-anchored-popover";

const OPEN_DELAY = 250;
/** Long enough to move the pointer from the anchor onto the tooltip. */
const CLOSE_DELAY = 120;

export interface TooltipProps {
  /** Extra help. Whatever it says must also be available without hovering: in a label, in the row, or in the detail. */
  content: ReactNode;
  /** One element that passes its props on to the DOM. */
  children: ReactElement<{ "aria-describedby"?: string }>;
  side?: Side;
  align?: Align;
  /** Set when the anchor's own label already says the same thing, so a screen reader does not hear it twice. */
  silent?: boolean;
  className?: string;
}

/** Shows on hover and on keyboard focus. Escape closes it, and the pointer may move onto it. */
export function Tooltip({ content, children, side = "top", align = "center", silent = false, className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<Element | null>(null);
  const popover = useAnchoredPopover<HTMLSpanElement>(anchor, { open, side, align, gap: 6 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // The first Escape closes the tooltip. Without this it would also close the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  function schedule(next: boolean, delay: number) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  }

  function onFocus(event: FocusEvent<HTMLSpanElement>) {
    if (!event.target.matches(":focus-visible")) return;
    clearTimeout(timer.current);
    setOpen(true);
  }

  return (
    <span
      className="contents"
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") schedule(true, OPEN_DELAY);
      }}
      onPointerLeave={() => schedule(false, CLOSE_DELAY)}
      onPointerDown={() => schedule(false, 0)}
      onFocus={onFocus}
      onBlur={() => schedule(false, 0)}
      ref={(wrapper) => {
        anchor.current = wrapper?.firstElementChild ?? null;
      }}
    >
      {cloneElement(children, open && !silent ? { "aria-describedby": id } : {})}
      {open ? (
        <span
          ref={popover}
          id={id}
          role="tooltip"
          popover="manual"
          className={cn(
            "fixed z-50 block w-max max-w-72 rounded-md border border-line-strong bg-sheet-2 px-2.5 py-1.5",
            "text-left text-xs font-normal whitespace-normal text-ink shadow-overlay",
            className,
          )}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
