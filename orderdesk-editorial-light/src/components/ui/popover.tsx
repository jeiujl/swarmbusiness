"use client";

import clsx from "clsx";
import { useId, useState, type ReactNode } from "react";
import type { Placement } from "./anchor";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { useAnchored } from "./menu";

/**
 * A button that opens a small panel beside it: a picker, a few filters, an
 * explanation. For a list of actions use Menu; for a task use Dialog. The panel
 * is built when it opens, so its content always starts fresh.
 */
export function Popover({
  label,
  trigger,
  children,
  align = "start",
  side,
  variant,
  size,
  bare = false,
  className,
  panelClassName,
  tabIndex,
}: {
  /** Accessible name of the panel. */
  label: string;
  /** The button's content. */
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: Placement["align"];
  side?: Placement["side"];
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** No button styling, for a trigger that brings its own look. */
  bare?: boolean;
  className?: string;
  panelClassName?: string;
  tabIndex?: number;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const { button, box, onToggle } = useAnchored({ align, side }, (panel) =>
    panel.querySelector<HTMLElement>("[data-autofocus]")?.focus(),
  );
  const close = () => document.getElementById(id)?.hidePopover();

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        popoverTarget={id}
        tabIndex={tabIndex}
        className={bare ? className : buttonClass(variant, size, className)}
      >
        {trigger}
      </button>
      <div
        ref={box}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        // The content goes once the panel has closed. Any sooner, and the focus inside would go with
        // it, so the browser could not hand it back to the button.
        onBeforeToggle={(event) => event.newState === "open" && setOpen(true)}
        onToggle={(event) => {
          if (event.newState === "closed") setOpen(false);
          onToggle(event);
        }}
        className={clsx(
          "fixed m-0 max-h-[calc(100dvh-1rem)] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-panel bg-paper text-body text-ink shadow-pop open:animate-pop",
          panelClassName,
        )}
      >
        {open ? children(close) : null}
      </div>
    </>
  );
}
