"use client";

import { Check } from "lucide-react";
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { IconComponent } from "./icon";
import { place, raise } from "./place";

export interface MenuItem {
  label: string;
  /** A quieter second line. */
  detail?: string;
  icon?: IconComponent;
  /** Set on every item of a pick-one list. The picked one gets a tick. */
  checked?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/** What the button that opens the menu has to spread onto itself. */
export interface MenuTrigger {
  ref: (node: HTMLElement | null) => void;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export interface MenuProps {
  /** Names the list for screen readers: "Move NL-4131 to". */
  label: string;
  items: readonly (MenuItem | "divider")[];
  /** Which edge of the button the list lines up with. */
  align?: "start" | "end";
  /** Makes the list at least as wide as the button. */
  matchWidth?: boolean;
  /** Draws the button: `{(trigger) => <Button {...trigger}>Move</Button>}`. */
  children: (trigger: MenuTrigger) => ReactNode;
}

/**
 * A short list of actions, or a pick-one list, hanging off a button. Arrows, Home, End and typing a
 * first letter move through it; Escape closes it and returns to the button.
 */
export function Menu({ label, items, align = "start", matchWidth, children }: MenuProps) {
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [startAt, setStartAt] = useState<"first" | "last">("first");

  const show = (from: "first" | "last") => {
    setStartAt(from);
    setOpen(true);
  };
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) anchor?.focus();
  };

  return (
    <>
      {children({
        ref: setAnchor,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
        onClick: () => (open ? close(false) : show("first")),
        onKeyDown: (event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          show(event.key === "ArrowDown" ? "first" : "last");
        },
      })}
      {open && anchor && (
        <List
          id={id}
          label={label}
          items={items}
          align={align}
          matchWidth={matchWidth}
          anchor={anchor}
          startAt={startAt}
          onClose={close}
        />
      )}
    </>
  );
}

function List({
  id,
  label,
  items,
  align,
  matchWidth,
  anchor,
  startAt,
  onClose,
}: Pick<MenuProps, "label" | "items" | "matchWidth"> & {
  id: string;
  align: "start" | "end";
  anchor: HTMLElement;
  startAt: "first" | "last";
  onClose: (returnFocus: boolean) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const choices = () =>
    Array.from(
      list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled])') ?? [],
    );

  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    raise(element);
    const settle = () => place(element, anchor, { side: "bottom", align, gap: 6 });
    settle();
    window.addEventListener("resize", settle);
    window.addEventListener("scroll", settle, true);
    return () => {
      window.removeEventListener("resize", settle);
      window.removeEventListener("scroll", settle, true);
    };
  }, [anchor, align]);

  useEffect(() => {
    const available = choices();
    const picked = available.find((item) => item.getAttribute("aria-checked") === "true");
    (picked ?? available.at(startAt === "first" ? 0 : -1))?.focus({ preventScroll: true });
  }, [startAt]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!list.current?.contains(target) && !anchor.contains(target)) onClose(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [anchor, onClose]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Tab") {
      onClose(false);
      return;
    }
    if (event.key === "Escape") {
      // Only the menu closes, not the drawer it may be sitting in.
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
      return;
    }

    const available = choices();
    const current = available.indexOf(document.activeElement as HTMLElement);
    const focus = (index: number) => {
      event.preventDefault();
      available.at(index % available.length)?.focus();
    };
    if (event.key === "ArrowDown") focus(current + 1);
    else if (event.key === "ArrowUp") focus(current <= 0 ? -1 : current - 1);
    else if (event.key === "Home") focus(0);
    else if (event.key === "End") focus(-1);
    else if (event.key.length === 1 && event.key !== " " && !event.metaKey && !event.ctrlKey) {
      const now = Date.now();
      const text = (now - typed.current.at < 600 ? typed.current.text : "") + event.key;
      typed.current = { text, at: now };
      const from = text.length === 1 ? current + 1 : current;
      const match = [...available.slice(from), ...available.slice(0, from)].find((item) =>
        item.textContent.trim().toLocaleLowerCase().startsWith(text.toLocaleLowerCase()),
      );
      match?.focus();
    }
  };

  return (
    <div
      ref={list}
      id={id}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      style={{ minWidth: matchWidth ? anchor.offsetWidth : undefined }}
      className="surface-paper scroll-thin fixed inset-auto z-50 m-0 max-h-[min(26rem,80dvh)] w-max max-w-[min(22rem,calc(100vw-1rem))] min-w-44 overflow-y-auto rounded-md border border-steel-400 p-1 outline-none"
    >
      {items.map((item, index) =>
        item === "divider" ? (
          <div key={index} role="separator" className="mx-1 my-1 h-px bg-line" />
        ) : (
          <Fragment key={item.label}>
            <button
              type="button"
              role={item.checked === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={item.checked}
              aria-disabled={item.disabled || undefined}
              tabIndex={-1}
              onClick={() => {
                if (item.disabled) return;
                onClose(true);
                item.onSelect();
              }}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-xs px-2.5 py-2 text-left focus-visible:-outline-offset-2 pointer-coarse:min-h-11",
                item.disabled && "opacity-50",
                item.danger
                  ? "text-red-700 hover:bg-red-100 focus:bg-red-100"
                  : "hover:bg-steel-100 focus:bg-steel-100",
              )}
            >
              {item.icon && (
                <item.icon aria-hidden="true" strokeWidth={2} className="size-4 shrink-0" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.label}</span>
                {item.detail && (
                  <span className="mt-0.5 block text-sm text-muted">{item.detail}</span>
                )}
              </span>
              {item.checked !== undefined && (
                <Check
                  aria-hidden="true"
                  strokeWidth={2.6}
                  className={cn("size-4 shrink-0", !item.checked && "invisible")}
                />
              )}
            </button>
          </Fragment>
        ),
      )}
    </div>
  );
}
