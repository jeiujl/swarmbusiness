"use client";

import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PickListOption<T extends string> {
  value: T;
  title: string;
  /** One quiet line under the title: "7:42 PM, after hours". */
  detail?: ReactNode;
  /** Right-hand side, such as `<UrgencyFlag variant="icon" />`. */
  mark?: ReactNode;
}

export interface PickListProps<T extends string> {
  /** Names the list for screen readers. */
  label: string;
  value: T;
  options: readonly PickListOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

/** Full-width rows in a Panel, one of them picked. Arrow keys move the pick. */
export function PickList<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: PickListProps<T>) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("divide-y divide-steel-100", className)}
    >
      {options.map((option) => {
        const picked = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "relative flex min-h-11 cursor-pointer items-start gap-3 py-2.5 pr-3.5 pl-4",
              "has-focus-visible:z-1 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-(--ring)",
              picked
                ? "bg-hivis-100 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-hivis"
                : "hover:bg-hover",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={picked}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none outline-none"
            />
            <span className="min-w-0 flex-1">
              <span className="block leading-snug font-semibold">{option.title}</span>
              {option.detail && (
                <span className="mt-0.5 block text-sm text-muted">{option.detail}</span>
              )}
            </span>
            {option.mark && <span className="mt-1 shrink-0">{option.mark}</span>}
          </label>
        );
      })}
    </div>
  );
}
