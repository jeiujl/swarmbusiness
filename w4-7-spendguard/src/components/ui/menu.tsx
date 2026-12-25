"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  cloneElement, createContext, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode, type Ref,
  type RefObject, useContext, useEffect, useId, useRef, useState,
} from "react";
import { cn } from "@/lib/cn";
import type { Align, Side } from "./place-popover";
import { useAnchoredPopover } from "./use-anchored-popover";

const ITEMS = '[role^="menuitem"]:not([aria-disabled="true"])';

/** Closes the menu, hands the focus back to the button, then does the thing. */
const ChooseContext = createContext<(action: () => void) => void>((action) => action());

interface TriggerProps {
  ref?: Ref<HTMLButtonElement>;
  id?: string;
  "aria-haspopup"?: "menu";
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export interface MenuProps {
  /** Names the menu for screen readers: "Scenarios". */
  label: string;
  /** A Button or another element that renders one <button> and passes its props on. */
  trigger: ReactElement<TriggerProps>;
  /** MenuItem, MenuChoice, MenuLabel and MenuSeparator elements. */
  children: ReactNode;
  side?: Side;
  align?: Align;
  /** Sets the width: "w-72". */
  className?: string;
}

/**
 * A button that opens a list of actions. Arrow keys, Home, End and the first letters of a name move through it,
 * Escape and a click outside close it, and Tab moves on.
 */
export function Menu({ label, trigger, children, side = "bottom", align = "start", className = "min-w-48" }: MenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useAnchoredPopover<HTMLDivElement>(button, { open, side, align });
  const startAt = useRef<"first" | "last">("first");
  const typed = useRef({ text: "", at: 0 });

  useEffect(() => {
    if (!open) return;
    const items = [...(list.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
    const chosen = items.find((item) => item.getAttribute("aria-checked") === "true");
    (startAt.current === "last" ? items.at(-1) : (chosen ?? items[0]))?.focus();

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!list.current?.contains(target) && !button.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, list]);

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>(ITEMS)];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const move = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (move !== undefined) {
      event.preventDefault();
      items[(move + items.length) % items.length]?.focus();
    } else if (event.key === "Escape") {
      // Closes only the menu, not the dialog it may be in.
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      // From the button, the browser's own Tab goes on to the next control.
      close();
    } else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const { text, at: last } = typed.current;
      const search = (event.timeStamp - last < 600 ? text : "") + event.key.toLowerCase();
      typed.current = { text: search, at: event.timeStamp };
      const from = search.length === 1 ? at + 1 : at;
      const order = [...items.slice(from), ...items.slice(0, from)];
      order.find((item) => item.textContent.trim().toLowerCase().startsWith(search))?.focus();
    }
  }

  return (
    <>
      {cloneElement(trigger, {
        ref: button,
        id: trigger.props.id ?? `${id}-button`,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? id : undefined,
        onClick: (event) => {
          trigger.props.onClick?.(event);
          startAt.current = "first";
          setOpen(!open);
        },
        onKeyDown: (event) => {
          trigger.props.onKeyDown?.(event);
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          startAt.current = event.key === "ArrowUp" ? "last" : "first";
          setOpen(true);
        },
      })}
      {open ? (
        <div
          ref={list}
          id={id}
          role="menu"
          aria-label={label}
          popover="manual"
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className={cn(
            "appear fixed z-50 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-lg border border-line-strong bg-sheet-2 py-1",
            "text-left font-normal whitespace-normal text-ink shadow-overlay outline-none",
            // Keeps the item with the focus clear of the strip that covers the bottom edge.
            "scroll-pb-6",
            className,
          )}
        >
          <ChooseContext
            value={(action) => {
              close();
              action();
            }}
          >
            {children}
          </ChooseContext>
          <MoreBelow list={list} />
        </div>
      ) : null}
    </>
  );
}

/** Says that a long menu goes on below its edge, the way system menus do. Gone once the end is in view. */
function MoreBelow({ list }: { list: RefObject<HTMLDivElement | null> }) {
  const [more, setMore] = useState(false);

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const check = () => setMore(element.scrollTop + element.clientHeight < element.scrollHeight - 1);
    check();
    element.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      element.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [list]);

  if (!more) return null;
  return (
    <div
      aria-hidden
      // Reaches 1px past the list's own padding, or a sliver of text shows under it on a scaled screen.
      className={cn(
        "pointer-events-none sticky -bottom-1.25 -mt-6 flex h-6 items-center justify-center",
        "border-t border-line bg-sheet-2 text-ink-2",
      )}
    >
      <ChevronDown size={14} />
    </div>
  );
}

interface ItemContent {
  children: ReactNode;
  /** A second line in quieter text. */
  description?: ReactNode;
  disabled?: boolean;
  onSelect: () => void;
}

const ITEM = cn(
  "flex w-full items-start gap-2 px-3 py-1.5 text-left text-base transition-colors duration-150",
  "hover:bg-sheet-3 focus:bg-sheet-3 focus-visible:-outline-offset-2 max-lg:min-h-11 max-lg:items-center",
  "aria-disabled:cursor-not-allowed aria-disabled:text-ink-3 aria-disabled:hover:bg-transparent",
);

export type MenuItemProps = ItemContent;

export function MenuItem({ children, description, disabled = false, onSelect }: MenuItemProps) {
  const choose = useContext(ChooseContext);
  return (
    <button
      type="button"
      role="menuitem"
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) choose(onSelect);
      }}
      className={ITEM}
    >
      <ItemText description={description} disabled={disabled}>
        {children}
      </ItemText>
    </button>
  );
}

export interface MenuChoiceProps extends ItemContent {
  checked: boolean;
}

/** One of several, with a check mark on the current one. */
export function MenuChoice({ children, description, disabled = false, checked, onSelect }: MenuChoiceProps) {
  const choose = useContext(ChooseContext);
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      tabIndex={-1}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) choose(onSelect);
      }}
      className={ITEM}
    >
      <Check size={14} strokeWidth={2.5} aria-hidden className={cn("mt-0.75 shrink-0", !checked && "invisible")} />
      <ItemText description={description} disabled={disabled}>
        {children}
      </ItemText>
    </button>
  );
}

function ItemText({ children, description, disabled }: Pick<ItemContent, "children" | "description" | "disabled">) {
  return (
    <span className="min-w-0">
      {children}
      {description ? <span className={cn("block text-xs", !disabled && "text-ink-2")}>{description}</span> : null}
    </span>
  );
}

/** Names the items after it. */
export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <div role="presentation" className="px-3 pt-1.5 pb-1 text-xs text-ink-2">
      {children}
    </div>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 border-t border-line" />;
}
