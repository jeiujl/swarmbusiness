"use client";

import clsx from "clsx";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";

export interface MenuItem {
  label: string;
  /** A second, quieter line. */
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
  onSelect: () => void;
}

/**
 * A button that opens a short list of actions. The list lives in the browser's
 * top layer, so no scrolling container can clip it, and it closes on Escape or
 * a click elsewhere without any listeners of ours.
 */
export function Menu({
  label,
  children,
  items,
  align = "end",
  variant,
  size,
  className,
}: {
  /** Accessible name of the list. */
  label: string;
  /** The button's content. */
  children: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const entries = () =>
    [...(list.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)") ?? [])];

  function place() {
    const anchor = button.current!.getBoundingClientRect();
    const box = list.current!;
    const left = align === "end" ? anchor.right - box.offsetWidth : anchor.left;
    const below = anchor.bottom + 4;
    const above = anchor.top - box.offsetHeight - 4;
    const fits = below + box.offsetHeight <= window.innerHeight - 8 || above < 8;
    box.style.left = `${Math.max(8, Math.min(left, window.innerWidth - box.offsetWidth - 8))}px`;
    box.style.top = `${fits ? below : above}px`;
  }

  function onKeyDown(event: KeyboardEvent) {
    const all = entries();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        popoverTarget={id}
        className={buttonClass(variant, size, className)}
      >
        {children}
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onToggle={(event) => {
          if (event.newState !== "open") return;
          place();
          entries()[0]?.focus();
        }}
        onKeyDown={onKeyDown}
        className="fixed m-0 min-w-52 rounded-panel bg-paper p-1 text-ink shadow-pop"
      >
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={item.disabled}
            onClick={() => {
              list.current?.hidePopover();
              item.onSelect();
            }}
            className={clsx(
              "flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left text-body",
              "outline-none hover:bg-well focus-visible:bg-well disabled:opacity-45",
            )}
          >
            {item.icon ? <span className="mt-0.5 shrink-0 text-ink-2">{item.icon}</span> : null}
            <span className="min-w-0">
              <span className="block">{item.label}</span>
              {item.hint ? <span className="block text-small text-ink-3">{item.hint}</span> : null}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
