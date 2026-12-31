"use client";

import clsx from "clsx";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { stepWithArrows } from "./form";

/**
 * Several views of the same thing, one at a time. The panel is a function so
 * only the view on show is built.
 */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  children,
  className,
}: {
  label: string;
  /** count sits after the label: how many things are in that view. */
  tabs: { value: T; label: ReactNode; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  children: (value: T) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const strip = useRef<HTMLDivElement>(null);
  // In a narrow window the strip scrolls, and the view on show may stand past its edge.
  useEffect(() => {
    const all = strip.current;
    const on = all?.querySelector("[aria-selected=true]");
    if (!all || !on) return;
    const [edge, tab] = [all.getBoundingClientRect(), on.getBoundingClientRect()];
    all.scrollLeft += Math.max(0, tab.right - edge.right) - Math.max(0, edge.left - tab.left);
  }, [value]);
  return (
    <div className={className}>
      <div
        ref={strip}
        role="tablist"
        aria-label={label}
        onKeyDown={stepWithArrows}
        className="flex gap-6 overflow-x-auto border-b border-line [scrollbar-width:none]"
      >
        {tabs.map((tab) => {
          const on = tab.value === value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              id={`${id}-${tab.value}`}
              aria-selected={on}
              aria-controls={`${id}-panel`}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(tab.value)}
              className={clsx(
                "relative inline-flex h-10 shrink-0 items-center gap-2 text-body font-medium whitespace-nowrap transition-colors",
                "focus-visible:-outline-offset-2 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5",
                on ? "text-ink after:bg-ink" : "text-ink-2 hover:text-ink",
              )}
            >
              {tab.label}
              {tab.count === undefined ? null : (
                <span className="text-small font-normal text-ink-3">{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} className="pt-5">
        {children(value)}
      </div>
    </div>
  );
}
