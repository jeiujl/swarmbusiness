"use client";

import { Check, ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "./cn";

/** One choice from a few. Arrow keys move between options. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  size = "md",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: ReactNode; title?: string }[];
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  const name = useId();
  return (
    <fieldset
      className={cn("inline-flex rounded-sm border border-rule-strong", className)}
      aria-label={label}
    >
      {options.map((option) => (
        <label
          key={option.value}
          title={option.title}
          className={cn(
            "relative flex flex-1 cursor-pointer items-center justify-center gap-1.5 font-medium whitespace-nowrap text-ink-2",
            "border-l border-rule-strong transition-colors duration-100 first:rounded-l-xs first:border-l-0 last:rounded-r-xs hover:bg-hover hover:text-ink",
            "has-checked:bg-ink has-checked:text-on-ink",
            "forced-colors:has-checked:bg-[Highlight] forced-colors:has-checked:text-[HighlightText]",
            "has-focus-visible:z-10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink",
            size === "sm" ? "h-7 px-2 text-caption" : "h-8 px-2.5 text-body",
            "pointer-coarse:h-11",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
  className,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "group flex min-h-7 cursor-pointer items-center gap-2 text-body text-ink-2 hover:text-ink has-checked:text-ink pointer-coarse:min-h-11",
        disabled && "pointer-events-none opacity-45",
        className,
      )}
    >
      <span className="relative flex size-4 shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 cursor-pointer appearance-none rounded-xs border border-rule-strong bg-raised checked:border-ink checked:bg-ink"
        />
        <Check
          size={12}
          strokeWidth={3}
          aria-hidden="true"
          className="pointer-events-none relative text-on-ink opacity-0 peer-checked:opacity-100 forced-colors:hidden"
        />
      </span>
      {children}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex min-h-8 cursor-pointer items-center justify-between gap-3 text-body pointer-coarse:min-h-11",
        className,
      )}
    >
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className={cn(
          "relative h-4.5 w-8 shrink-0 cursor-pointer appearance-none rounded-full border border-rule-strong bg-sunk transition-colors duration-150",
          "before:absolute before:top-1/2 before:left-0.5 before:size-3 before:-translate-y-1/2 before:rounded-full before:bg-ink-3 before:transition-transform before:duration-150",
          "checked:border-ink checked:bg-ink checked:before:translate-x-3.5 checked:before:bg-on-ink",
          "forced-colors:before:hidden",
        )}
      />
    </label>
  );
}

export function Select({
  label,
  hideLabel,
  className,
  children,
  ...props
}: ComponentProps<"select"> & { label: string; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-caption text-ink-2"}>
        {label}
      </label>
      <span className="relative">
        <select
          id={id}
          className="h-8 w-full appearance-none truncate rounded-sm border border-rule-strong bg-raised pr-7 pl-2.5 text-body text-ink transition-colors duration-100 hover:border-ink pointer-coarse:h-11"
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-ink-3"
        />
      </span>
    </div>
  );
}

/** Range input with its current value beside the label. */
export function Slider({
  label,
  value,
  display,
  onChange,
  className,
  hint,
  ...props
}: Omit<ComponentProps<"input">, "onChange" | "value" | "type"> & {
  label: ReactNode;
  value: number;
  /** Formatted value, also read out by screen readers. */
  display: string;
  onChange: (value: number) => void;
  hint?: ReactNode;
}) {
  const id = useId();
  const min = Number(props.min ?? 0);
  const max = Number(props.max ?? 100);
  const filled = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-body text-ink-2">
          {label}
        </label>
        <output htmlFor={id} className="figure text-body text-ink">
          {display}
        </output>
      </div>
      <input
        id={id}
        type="range"
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{
          background: `linear-gradient(to right, var(--ink) ${filled}%, var(--rule-strong) ${filled}%) center / 100% 2px no-repeat`,
        }}
        className={cn(
          "h-6 w-full cursor-pointer appearance-none pointer-coarse:h-11",
          "[&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-paper [&::-webkit-slider-thumb]:bg-ink",
          "[&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-paper [&::-moz-range-thumb]:bg-ink",
        )}
        {...props}
      />
      {hint ? <p className="text-caption text-ink-3">{hint}</p> : null}
    </div>
  );
}

export function TextField({
  label,
  hideLabel,
  className,
  error,
  ...props
}: ComponentProps<"input"> & { label: string; hideLabel?: boolean; error?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-caption text-ink-2"}>
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="h-8 w-full rounded-sm border border-rule-strong bg-raised px-2.5 text-body text-ink transition-colors duration-100 placeholder:text-ink-3 hover:border-ink aria-invalid:border-danger pointer-coarse:h-11"
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
