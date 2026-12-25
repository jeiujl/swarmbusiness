"use client";

import { type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** A figure after the label: how many rows this filter shows. */
  count?: number;
  disabled?: boolean;
}

export interface SegmentedProps<T extends string> {
  /** What is being chosen, for screen readers: "Decision". */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
}

/**
 * One choice out of a few, all visible. These are real radio buttons, so Tab enters the group once and the arrow
 * keys move the choice. For more than five options, or long names, use a Select.
 */
export function Segmented<T extends string>({ label, options, value, onValueChange, className }: SegmentedProps<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "inline-flex max-w-full overflow-x-auto rounded-md border border-control [scrollbar-width:none]",
        className,
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "relative flex h-7.5 shrink-0 cursor-pointer items-center gap-1.5 px-3 max-lg:h-11 pointer-coarse:h-11",
            "text-sm whitespace-nowrap text-ink-2 transition-colors duration-150 not-first:border-l not-first:border-line",
            "hover:text-ink has-checked:bg-sheet-3 has-checked:font-medium has-checked:text-ink",
            "has-disabled:cursor-not-allowed has-disabled:text-ink-3",
            "has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ink",
            // The chosen one is underlined in ink, so it does not depend on a faint change of ground.
            "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-transparent",
            "has-checked:after:bg-ink has-checked:after:mark-fill",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            disabled={option.disabled}
            onChange={() => onValueChange(option.value)}
            className="absolute inset-0 cursor-[inherit] appearance-none outline-none"
          />
          {/* The space is only heard: it keeps a screen reader from running the two together. */}
          {option.label}{" "}
          {option.count === undefined ? null : <span className="figure text-xs text-ink-3">{option.count}</span>}
        </label>
      ))}
    </div>
  );
}
