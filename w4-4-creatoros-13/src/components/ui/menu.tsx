"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "./icons";

function itemsIn(menu: HTMLElement | null): HTMLElement[] {
  return Array.from(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([aria-disabled])') ?? []);
}

/**
 * A button that opens a short list of actions. Arrow keys, Home, End and the
 * first letter all move around it; Escape closes it.
 *
 *   <Menu label="Switch creator" button="Maya">
 *     <MenuGroup label="Demo creators">
 *       <MenuItem checked onSelect={...}>Maya</MenuItem>
 *     </MenuGroup>
 *     <MenuItem onSelect={...}>Start over</MenuItem>
 *   </Menu>
 */
export function Menu({
  label,
  button,
  children,
  align = "left",
  className = "",
  buttonClassName = "",
}: {
  /** What the menu is for, read out before the button's own text. */
  label: string;
  button: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
  className?: string;
  buttonClassName?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const current = menu.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    (current ?? itemsIn(menu.current)[0])?.focus();
    const closeOutside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    const items = itemsIn(menu.current);
    const at = items.indexOf(document.activeElement as HTMLElement);
    const byLetter = () => {
      if (event.key.length !== 1 || event.metaKey || event.ctrlKey) return undefined;
      const rest = [...items.slice(at + 1), ...items.slice(0, at + 1)];
      return rest.find((item) => item.textContent?.trim().toLowerCase().startsWith(event.key.toLowerCase()));
    };
    const target =
      event.key === "ArrowDown"
        ? items[(at + 1) % items.length]
        : event.key === "ArrowUp"
          ? items[(at - 1 + items.length) % items.length]
          : event.key === "Home"
            ? items[0]
            : event.key === "End"
              ? items.at(-1)
              : event.key === " "
                ? undefined
                : byLetter();
    if (target) {
      event.preventDefault();
      target.focus();
    } else if (event.key === "Escape") {
      // Only this menu closes, not the dialog it may be in.
      event.preventDefault();
      close();
    }
  }

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex min-h-11 items-center justify-between gap-2 rounded-md border border-edge bg-sheet px-3 text-left text-sm font-medium transition-colors hover:border-soot ${buttonClassName}`}
      >
        <span className="sr-only">{label}. </span>
        <span className="min-w-0">{button}</span>
        <Icon name="chevron" className={`size-4.5 text-graphite transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={label}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest('[role^="menuitem"]')) close();
          }}
          className={`absolute top-full z-30 mt-1.5 max-h-[min(30rem,70dvh)] w-max max-w-[min(19rem,100vw-5.5rem)] min-w-full overflow-y-auto rounded-md border border-edge bg-sheet p-1 shadow-lift ${align === "right" ? "right-0" : "left-0"}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** Items that belong together, with a line above every group but the first. */
export function MenuGroup({ label, children }: { label?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={label ? id : undefined}
      className="not-first:mt-1 not-first:border-t not-first:border-rule not-first:pt-1"
    >
      {label && (
        <p id={id} className="px-2.5 pt-1.5 pb-1 text-xs text-graphite">
          {label}
        </p>
      )}
      {children}
    </div>
  );
}

export function MenuItem({
  onSelect,
  checked,
  hint,
  children,
}: {
  onSelect: () => void;
  /** Leave out for actions. True or false for one choice out of a list. */
  checked?: boolean;
  /** A second line that says more. */
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role={checked === undefined ? "menuitem" : "menuitemradio"}
      aria-checked={checked}
      tabIndex={-1}
      onClick={onSelect}
      className="flex min-h-9 w-full items-start gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-sm hover:bg-well focus-visible:bg-well focus-visible:-outline-offset-2 pointer-coarse:min-h-11 pointer-coarse:py-2.5"
    >
      {checked !== undefined && (
        <Icon name="check" className={`mt-px size-4.5 text-ink ${checked ? "" : "invisible"}`} />
      )}
      <span className="min-w-0">
        <span className="block font-medium">{children}</span>
        {hint && <span className="block text-graphite">{hint}</span>}
      </span>
    </button>
  );
}
