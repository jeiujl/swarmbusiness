"use client";

import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { CONTROL_BOX, CONTROL_TEXT, useFieldControl } from "./field";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

type NativeSelectProps = Omit<ComponentProps<"select">, "value" | "onChange" | "children" | "size">;

export interface SelectProps<T extends string> extends NativeSelectProps {
  options: readonly SelectOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
  /** `sm` for a filter in a toolbar. */
  size?: "sm" | "md";
}

/** The browser's own select, so it works with every keyboard, screen reader and phone. */
export function Select<T extends string>({ options, value, onValueChange, size = "md", className, ...rest }: SelectProps<T>) {
  const field = useFieldControl(rest);
  return (
    <span className={cn("relative block", className)}>
      <select
        value={value}
        onChange={(event) => onValueChange(event.target.value as T)}
        className={cn(
          CONTROL_BOX,
          CONTROL_TEXT[size],
          "cursor-pointer appearance-none truncate pr-8 pl-2.5 max-lg:h-11",
          size === "sm" ? "h-8" : "h-9",
        )}
        {...rest}
        {...field}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled} className="bg-sheet text-ink">
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        strokeWidth={2}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-2"
      />
    </span>
  );
}
