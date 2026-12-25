"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useRef, useState } from "react";
import type { ComponentProps, Ref } from "react";
import { cn } from "@/lib/cn";
import type { ClockTime } from "@/lib/types";
import { useControlWiring } from "./field";

/*
 * Every control here takes `value` and calls `onChange` with the new value, not with an event.
 * Inside a Field they need no id. On their own they need an `aria-label`.
 */

const BOX =
  "w-full min-w-0 rounded-sm border border-field-edge bg-field text-ink transition-colors duration-100 " +
  "placeholder:text-muted hover:border-steel-500 aria-invalid:border-emergency aria-invalid:bg-red-100/40 " +
  "disabled:border-line disabled:bg-hover disabled:text-muted";

/** 16px on touch screens, because iOS zooms the page into anything smaller. */
const LINE = "h-10 px-3 text-base pointer-coarse:h-11 pointer-coarse:text-[1rem]";

type NativeInput = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "prefix">;

export interface TextInputProps extends NativeInput {
  value: string;
  onChange: (value: string) => void;
}

export function TextInput({ onChange, className, ...rest }: TextInputProps) {
  const wiring = useControlWiring(rest);
  return (
    <input
      type="text"
      {...rest}
      {...wiring}
      onChange={(event) => onChange(event.target.value)}
      className={cn(BOX, LINE, className)}
    />
  );
}

export interface TextAreaProps extends Omit<
  ComponentProps<"textarea">,
  "value" | "defaultValue" | "onChange"
> {
  value: string;
  onChange: (value: string) => void;
}

/** Grows with its text where the browser supports it. `rows` is the starting height. */
export function TextArea({ onChange, className, rows = 3, ...rest }: TextAreaProps) {
  const wiring = useControlWiring(rest);
  return (
    <textarea
      {...rest}
      {...wiring}
      rows={rows}
      onChange={(event) => onChange(event.target.value)}
      className={cn(
        BOX,
        "field-sizing-content scroll-thin px-3 py-2 text-base pointer-coarse:text-[1rem]",
        className,
      )}
      style={{ minHeight: `calc(${rows}lh + 1.125rem)` }}
    />
  );
}

export interface NumberInputProps extends Omit<NativeInput, "type" | "min" | "max"> {
  value: number;
  /** Called only with whole, usable numbers. */
  onChange: (value: number) => void;
  /** Printed inside the box: "$". */
  prefix?: string;
  /** Printed after the number: "min". */
  suffix?: string;
  min?: number;
  max?: number;
}

/**
 * Whole numbers. Somebody retyping a price passes through an empty box and half-typed figures, so
 * those stay in the box and never reach `onChange`. Leaving the box puts the last good number back.
 */
export function NumberInput({
  value,
  onChange,
  prefix,
  suffix,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  onBlur,
  onKeyDown,
  className,
  ...rest
}: NumberInputProps) {
  const wiring = useControlWiring(rest);
  const [draft, setDraft] = useState<string | null>(null);

  const usable = (text: string) => {
    const number = Number(text);
    return text !== "" && Number.isInteger(number) && number >= min && number <= max;
  };
  const step = (amount: number) => {
    const next = Math.min(max, Math.max(min, value + amount));
    setDraft(null);
    if (next !== value) onChange(next);
  };

  return (
    <div className={cn("relative", className)}>
      {prefix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted"
        >
          {prefix}
        </span>
      )}
      <input
        {...rest}
        {...wiring}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        role="spinbutton"
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max === Number.MAX_SAFE_INTEGER ? undefined : max}
        aria-valuetext={`${prefix ?? ""}${value}${suffix ? ` ${suffix}` : ""}`}
        aria-invalid={draft !== null && !usable(draft) ? true : wiring["aria-invalid"]}
        value={draft ?? String(value)}
        onChange={(event) => {
          const text = event.target.value.replace(/[^\d-]/g, "");
          setDraft(text);
          if (usable(text)) onChange(Number(text));
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          step((event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1));
        }}
        onBlur={(event) => {
          setDraft(null);
          onBlur?.(event);
        }}
        className={cn(BOX, LINE, "tabular-nums", prefix && "pl-7", suffix && "pr-12")}
      />
      {suffix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted"
        >
          {suffix}
        </span>
      )}
    </div>
  );
}

export interface TimeInputProps extends Omit<NativeInput, "type"> {
  /** 24-hour "HH:MM", whatever the browser shows. */
  value: ClockTime;
  /** Not called while the time is incomplete. */
  onChange: (value: ClockTime) => void;
}

export function TimeInput({ onChange, className, ...rest }: TimeInputProps) {
  const wiring = useControlWiring(rest);
  return (
    <input
      {...rest}
      {...wiring}
      type="time"
      onChange={(event) => {
        if (event.target.value) onChange(event.target.value.slice(0, 5));
      }}
      className={cn(BOX, LINE, "tabular-nums", className)}
    />
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string> extends Omit<
  ComponentProps<"select">,
  "value" | "defaultValue" | "onChange" | "children" | "multiple" | "size"
> {
  value: T;
  options: readonly SelectOption<T>[];
  onChange: (value: T) => void;
}

/** The browser's own list, so it works the way each phone and laptop expects. */
export function Select<T extends string>({
  options,
  onChange,
  className,
  ...rest
}: SelectProps<T>) {
  const wiring = useControlWiring(rest);
  return (
    <div className={cn("relative", className)}>
      <select
        {...rest}
        {...wiring}
        onChange={(event) => {
          const picked = options.find((option) => option.value === event.target.value);
          if (picked) onChange(picked.value);
        }}
        className={cn(BOX, LINE, "appearance-none truncate pr-9")}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

export interface SearchInputProps extends Omit<NativeInput, "type" | "aria-label" | "ref"> {
  /** Names the box for screen readers and doubles as the placeholder unless one is given. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  ref?: Ref<HTMLInputElement>;
}

export function SearchInput({
  label,
  value,
  onChange,
  placeholder = label,
  className,
  onKeyDown,
  ...rest
}: SearchInputProps) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
      />
      <input
        {...rest}
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          // Escape empties the box first. A second press is free to close whatever holds it.
          if (event.key === "Escape" && value) {
            event.preventDefault();
            event.stopPropagation();
            onChange("");
          }
        }}
        className={cn(
          BOX,
          LINE,
          "appearance-none pl-9 [&::-webkit-search-cancel-button]:appearance-none",
          value && "pr-10",
        )}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            box.current?.querySelector("input")?.focus();
          }}
          className="tap-target absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-xs text-muted hover:bg-hover hover:text-ink"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>
  );
}
