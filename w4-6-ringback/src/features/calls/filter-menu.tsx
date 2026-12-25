"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { place, raise } from "@/components/ui/place";
import { Checkbox } from "@/components/ui/toggles";
import type { FilterGroup } from "@/lib/call-log";
import type { CallFilters } from "@/lib/call-filters";
import { cn } from "@/lib/cn";
import { count } from "@/lib/format";

export interface FilterMenuProps {
  group: FilterGroup;
  onChange: (filters: CallFilters) => void;
}

/**
 * A list with several ticks, hanging off a button. It stays open while you pick. Arrows move through
 * it, Tab leaves it for the next filter and Escape returns to the button.
 */
export function FilterMenu({ group, onChange }: FilterMenuProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const whole = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const pressed = (event: PointerEvent) => {
      if (!whole.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", pressed, true);
    return () => window.removeEventListener("pointerdown", pressed, true);
  }, [open]);

  return (
    <div
      ref={whole}
      className="flex"
      onBlur={(event) => {
        // Null when the window itself loses focus. The list should still be there on coming back.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        anchor.current?.focus();
      }}
    >
      <button
        ref={anchor}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" || open) return;
          event.preventDefault();
          setOpen(true);
        }}
        className={cn(
          "flex h-10 items-center gap-1.5 rounded-sm border bg-field px-3 whitespace-nowrap hover:bg-hover pointer-coarse:h-11",
          group.picked > 0 ? "border-navy-950 inset-ring inset-ring-navy-950" : "border-field-edge",
        )}
      >
        {group.label}
        {group.picked > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-xs bg-navy-950 px-1 text-xs font-semibold text-white tabular-nums">
            {group.picked}
            <span className="sr-only"> picked</span>
          </span>
        )}
        <ChevronDown aria-hidden="true" strokeWidth={2.2} className="size-4 text-muted" />
      </button>
      {open && <Options id={id} anchor={anchor} group={group} onChange={onChange} />}
    </div>
  );
}

function Options({
  id,
  anchor,
  group,
  onChange,
}: FilterMenuProps & { id: string; anchor: RefObject<HTMLButtonElement | null> }) {
  const list = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const popup = list.current;
    const button = anchor.current;
    if (!popup || !button) return;
    const settle = () => place(popup, button, { side: "bottom", align: "start", gap: 6 });
    raise(popup);
    settle();
    const boxes = popup.querySelectorAll<HTMLInputElement>("input");
    const first = [...boxes].find((box) => box.checked) ?? boxes[0];
    first?.focus({ preventScroll: true });
    window.addEventListener("resize", settle);
    window.addEventListener("scroll", settle, true);
    return () => {
      window.removeEventListener("resize", settle);
      window.removeEventListener("scroll", settle, true);
    };
  }, [anchor]);

  return (
    <div
      ref={list}
      id={id}
      role="group"
      aria-label={group.label}
      onKeyDown={(event) => {
        const boxes = [...event.currentTarget.querySelectorAll<HTMLInputElement>("input")];
        const at = boxes.indexOf(event.target as HTMLInputElement);
        const last = boxes.length - 1;
        const to =
          event.key === "ArrowDown"
            ? (at + 1) % boxes.length
            : event.key === "ArrowUp"
              ? (at + last) % boxes.length
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? last
                  : null;
        if (to === null) return;
        event.preventDefault();
        boxes[to]?.focus();
      }}
      className="surface-paper scroll-thin fixed inset-auto z-50 m-0 max-h-[min(28rem,80dvh)] w-max max-w-[calc(100vw-1rem)] min-w-60 overflow-y-auto rounded-md border border-steel-400 p-1 outline-none"
    >
      {group.options.map((option) => (
        <div key={option.value} className="relative">
          <Checkbox
            checked={option.picked}
            onChange={() => onChange(option.pressed)}
            label={
              <>
                {option.label}
                <span className="sr-only">, </span>
                <span
                  className={cn(
                    "absolute right-2.5 tabular-nums",
                    option.count === 0 ? "text-steel-400" : "text-muted",
                  )}
                >
                  {count(option.count)}
                  <span className="sr-only">{option.count === 1 ? " call" : " calls"}</span>
                </span>
              </>
            }
            className="rounded-xs py-1.5 pr-14 pl-2.5 hover:bg-hover"
          />
        </div>
      ))}
    </div>
  );
}
