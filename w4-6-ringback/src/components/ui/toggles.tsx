"use client";

import { Check } from "lucide-react";
import { useId } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useControlWiring, useFieldLabelId } from "./field";
import type { IconComponent } from "./icon";
import { Lamp } from "./lamp";

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  /** One line under the label saying what it changes. */
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * A rocker switch with its own lamp, for settings that take effect at once. The label is on the left
 * and the switch on the right, so a list of them lines up. Pass `hideLabel` when a table header
 * already names it.
 */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled,
  hideLabel = false,
  className,
}: ToggleProps & { hideLabel?: boolean }) {
  const id = useId();
  return (
    <label
      className={cn(
        "flex items-start justify-between gap-4 pointer-coarse:min-h-11 pointer-coarse:py-1",
        disabled ? "text-muted" : "cursor-pointer",
        hideLabel && "w-fit",
        className,
      )}
    >
      <span className={cn("min-w-0", hideLabel && "sr-only")}>
        <span id={`${id}label`} className="block font-medium">
          {label}
        </span>
        {hint && (
          <span id={`${id}hint`} className="mt-0.5 block text-sm text-muted">
            {hint}
          </span>
        )}
      </span>
      <span className="relative inline-flex h-6 w-12 shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          aria-labelledby={`${id}label`}
          aria-describedby={hint ? `${id}hint` : undefined}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 size-full cursor-[inherit] appearance-none rounded-sm border border-field-edge bg-hover transition-colors duration-100 checked:border-navy-950 checked:bg-navy-950 disabled:opacity-60"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 left-1 h-4 w-5 rounded-xs border border-field-edge bg-white transition-transform duration-100 peer-checked:translate-x-5 peer-checked:border-white"
        />
        <Lamp
          tone={checked ? "green" : "off"}
          size="sm"
          className={cn("pointer-events-none absolute top-2", checked ? "left-2" : "right-2")}
        />
      </span>
    </label>
  );
}

export function Checkbox({ checked, onChange, label, hint, disabled, className }: ToggleProps) {
  const id = useId();
  return (
    <label
      className={cn(
        "flex items-start gap-2.5 pointer-coarse:min-h-11 pointer-coarse:py-2.5",
        disabled ? "text-muted" : "cursor-pointer",
        className,
      )}
    >
      <span className="relative mt-px inline-flex size-4.5 shrink-0">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-labelledby={`${id}label`}
          aria-describedby={hint ? `${id}hint` : undefined}
          onChange={(event) => onChange(event.target.checked)}
          className="peer absolute inset-0 size-full cursor-[inherit] appearance-none rounded-xs border border-field-edge bg-field checked:border-navy-950 checked:bg-navy-950 disabled:opacity-60"
        />
        <Check
          aria-hidden="true"
          strokeWidth={3.5}
          className="pointer-events-none absolute inset-0 m-auto size-3.5 text-white opacity-0 peer-checked:opacity-100"
        />
      </span>
      <span className="min-w-0">
        <span id={`${id}label`}>{label}</span>
        {hint && (
          <span id={`${id}hint`} className="mt-0.5 block text-sm text-muted">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconComponent;
}

export interface SegmentedProps<T extends string> {
  /** Names the set. Not needed inside a Field with `group`. */
  label?: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}

/** Two to five choices side by side, one always picked. Arrow keys move between them. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedProps<T>) {
  const name = useId();
  const labelId = useFieldLabelId();
  const { "aria-describedby": describedBy } = useControlWiring({});
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-labelledby={label ? undefined : labelId}
      aria-describedby={describedBy}
      className={cn(
        "inline-flex max-w-full rounded-md border border-edge bg-field p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const Icon = option.icon;
        return (
          <label
            key={option.value}
            className={cn(
              "relative flex h-8.5 min-w-0 flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-xs px-3 whitespace-nowrap pointer-coarse:h-11 pointer-coarse:min-w-11",
              "font-display text-lg leading-none font-semibold transition-colors duration-100",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring)",
              value === option.value
                ? "bg-ink text-field"
                : "text-muted hover:bg-hover hover:text-ink",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none outline-none"
            />
            {Icon && <Icon aria-hidden="true" strokeWidth={2.2} className="size-4 shrink-0" />}
            <span className="-translate-y-px truncate">{option.label}</span>
          </label>
        );
      })}
    </div>
  );
}
