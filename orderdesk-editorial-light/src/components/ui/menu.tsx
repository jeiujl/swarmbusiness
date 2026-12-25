"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { follow, type Placement } from "./anchor";
import { buttonClass, IconButton, type ButtonSize, type ButtonVariant } from "./button";
import { Kbd } from "./kbd";

export interface MenuItem {
  label: string;
  /** A second, quieter line. */
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
  /** Goes to a page instead of doing something here. */
  href?: string;
  /** Deletes or discards something. */
  tone?: "danger";
  /** For a menu that picks one of several: is this the one in force? */
  checked?: boolean;
  /** Shortcut that does the same: "shift+p". */
  keys?: string;
  /** Starts a new group with a line above it. */
  divided?: boolean;
  onSelect?: () => void;
}

/** Tabbing on from an open panel closes it. It would cover whatever has the keyboard next. */
function closeWhenLeft(button: HTMLElement, box: HTMLElement): () => void {
  const onLeave = ({ relatedTarget: next }: FocusEvent) => {
    // Nothing next: the window itself lost the keyboard, and gets it back. The page around the
    // panel next: the mouse is on a label in it, which hands the keyboard to whatever it is in.
    if (!(next instanceof Node) || next.contains(box)) return;
    if (!box.contains(next) && !button.contains(next)) box.hidePopover();
  };
  for (const part of [button, box]) part.addEventListener("focusout", onLeave);
  return () => {
    for (const part of [button, box]) part.removeEventListener("focusout", onLeave);
  };
}

/** Wires a box in the browser's top layer to the button that opens it. */
export function useAnchored(placement: Placement, onOpen?: (box: HTMLDivElement) => void) {
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const onToggle = (event: { newState: string }) => {
    stop.current?.();
    stop.current = null;
    if (event.newState !== "open") return;
    const parts = [button.current!, box.current!] as const;
    const stops = [follow(...parts, placement), closeWhenLeft(...parts)];
    stop.current = () => stops.forEach((end) => end());
    onOpen?.(box.current!);
  };
  return { button, box, onToggle };
}

const entriesIn = (box: HTMLElement) => [
  ...box.querySelectorAll<HTMLElement>("[role^=menuitem]:not(:disabled)"),
];

/** Moves between options by arrow keys, Home and End, or by typing the start of a label. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const all = entriesIn(event.currentTarget);
  const at = all.indexOf(document.activeElement as HTMLElement);
  let to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
  if (to === undefined && /^[\p{L}\p{N}]$/u.test(event.key) && !event.ctrlKey && !event.metaKey) {
    const from = [...all.slice(at + 1), ...all.slice(0, at + 1)];
    const hit = from.find((el) => el.textContent?.trim().toLowerCase().startsWith(event.key.toLowerCase()));
    if (hit) to = all.indexOf(hit);
  }
  if (to === undefined || all.length === 0) return;
  event.preventDefault();
  event.stopPropagation();
  all[(to + all.length) % all.length].focus();
}

/**
 * A button that opens a short list of actions. The list lives in the browser's
 * top layer, so no scrolling container can clip it, and it closes on Escape or
 * a click elsewhere without any listeners of ours.
 */
export function Menu({
  label,
  children,
  icon,
  items,
  align = "end",
  variant,
  size,
  className,
  disabled,
}: {
  /** Accessible name of the list, and of the button when it shows only an icon. */
  label: string;
  /** The button's content. */
  children?: ReactNode;
  /** An icon-only button instead of one with words. */
  icon?: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const { button, box, onToggle } = useAnchored({ align }, (opened) => entriesIn(opened)[0]?.focus());
  const trigger = {
    ref: button,
    disabled,
    "aria-haspopup": "menu" as const,
    popoverTarget: id,
  };

  return (
    <>
      {icon ? (
        <IconButton label={label} icon={icon} className={className} {...trigger} />
      ) : (
        <button type="button" className={buttonClass(variant, size, className)} {...trigger}>
          {children}
        </button>
      )}
      <div
        ref={box}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        onToggle={onToggle}
        onKeyDown={moveFocus}
        className="fixed m-0 max-h-[calc(100dvh-1rem)] max-w-80 min-w-52 overflow-y-auto rounded-panel bg-paper p-1 text-ink shadow-pop open:animate-pop"
      >
        {items.map((item) => (
          <MenuEntry key={item.label} item={item} onDone={() => box.current?.hidePopover()} />
        ))}
      </div>
    </>
  );
}

function MenuEntry({ item, onDone }: { item: MenuItem; onDone: () => void }) {
  const picks = item.checked !== undefined;
  const shared = {
    role: picks ? "menuitemradio" : "menuitem",
    "aria-checked": item.checked,
    tabIndex: -1,
    onClick: () => {
      onDone();
      item.onSelect?.();
    },
    className: clsx(
      "flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left text-body touch:min-h-10",
      "outline-none hover:bg-well focus-visible:bg-well disabled:opacity-45",
      item.tone === "danger" && "text-stop",
    ),
  };
  const body = (
    <>
      {item.icon ? (
        <span className={clsx("mt-0.5 shrink-0", item.tone !== "danger" && "text-ink-2")}>{item.icon}</span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block">{item.label}</span>
        {item.hint ? <span className="block text-small text-ink-3">{item.hint}</span> : null}
      </span>
      {picks ? (
        <Check aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", !item.checked && "invisible")} />
      ) : null}
      {item.keys ? <Kbd keys={item.keys} className="shrink-0 pl-3" /> : null}
    </>
  );
  return (
    <>
      {item.divided ? <div role="separator" className="mx-2.5 my-1 h-px bg-line" /> : null}
      {item.href && !item.disabled ? (
        <Link href={item.href} {...shared}>
          {body}
        </Link>
      ) : (
        <button type="button" disabled={item.disabled} {...shared}>
          {body}
        </button>
      )}
    </>
  );
}
