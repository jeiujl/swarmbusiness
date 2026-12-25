"use client";

import { Search, X } from "lucide-react";
import { type ComponentProps, useRef } from "react";
import { cn } from "@/lib/cn";
import { CONTROL_BOX, CONTROL_TEXT, useFieldControl } from "./field";
import { IconButton } from "./icon-button";

export type TextInputProps = ComponentProps<"input">;

export function TextInput({ className, type = "text", ...rest }: TextInputProps) {
  const field = useFieldControl(rest);
  return (
    <input
      type={type}
      className={cn(CONTROL_BOX, CONTROL_TEXT.md, "h-9 px-2.5 max-lg:h-11", className)}
      {...rest}
      {...field}
    />
  );
}

export type TextAreaProps = ComponentProps<"textarea">;

/** Grows with its text up to a point, then scrolls. */
export function TextArea({ className, rows = 3, ...rest }: TextAreaProps) {
  const field = useFieldControl(rest);
  return (
    <textarea
      rows={rows}
      className={cn(
        CONTROL_BOX,
        CONTROL_TEXT.md,
        "block max-h-60 min-h-16 resize-y px-2.5 py-2 [field-sizing:content]",
        className,
      )}
      {...rest}
      {...field}
    />
  );
}

export interface SearchInputProps extends Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "aria-label" | "ref"> {
  /** The accessible name, and the placeholder unless you give another: "Search vendors". */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Sets the width. Full width on phones and 256px from 1024px up unless you say otherwise. */
  className?: string;
}

/** Filters as you type. Escape clears it, and so does the button that appears once there is text. */
export function SearchInput({
  label,
  value,
  onValueChange,
  placeholder = label,
  className = "w-full lg:w-64",
  onKeyDown,
  ...rest
}: SearchInputProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("relative", className)}>
      <Search
        size={14}
        strokeWidth={2}
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-3"
      />
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key !== "Escape" || value === "") return;
          event.preventDefault();
          event.stopPropagation();
          onValueChange("");
        }}
        className={cn(
          CONTROL_BOX,
          CONTROL_TEXT.sm,
          "h-8 px-8 max-lg:h-11 max-lg:pr-12 [&::-webkit-search-cancel-button]:hidden",
        )}
        {...rest}
      />
      {value ? (
        <IconButton
          icon={X}
          label="Clear search"
          size="sm"
          className="absolute top-1/2 right-0.5 -translate-y-1/2 max-lg:right-0"
          onClick={() => {
            onValueChange("");
            input.current?.focus();
          }}
        />
      ) : null}
    </div>
  );
}
