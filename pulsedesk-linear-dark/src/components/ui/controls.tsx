"use client";

import { Slider as RadixSlider, Switch as RadixSwitch } from "radix-ui";
import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

export function Switch({
  label,
  hideLabel = false,
  checked,
  onCheckedChange,
  disabled,
  className,
}: {
  label: ReactNode;
  /** Keep the label for screen readers only. */
  hideLabel?: boolean;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className="relative inline-flex h-4.5 w-7.5 shrink-0 items-center rounded-full border border-line-strong bg-raised after:absolute after:-inset-2 data-[state=checked]:border-ink data-[state=checked]:bg-ink disabled:opacity-50"
      >
        <RadixSwitch.Thumb className="ml-0.5 size-3 rounded-full bg-ink-2 transition-transform duration-120 data-[state=checked]:translate-x-3 data-[state=checked]:bg-canvas" />
      </RadixSwitch.Root>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm"}>
        {label}
      </label>
    </span>
  );
}

/** One value on a track. The number itself belongs next to it, set in text. */
export function Slider({
  label,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  valueText,
  className,
}: {
  /** Read out, not shown. */
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** What a screen reader should say instead of the bare number: "31 percent". */
  valueText?: string;
  className?: string;
}) {
  return (
    <RadixSlider.Root
      value={[value]}
      onValueChange={([next]) => onValueChange(next)}
      min={min}
      max={max}
      step={step}
      className={cn("relative flex h-6 w-full touch-none items-center select-none pointer-coarse:h-11", className)}
    >
      <RadixSlider.Track className="relative h-0.5 w-full grow rounded-full bg-line-strong">
        <RadixSlider.Range className="absolute h-full rounded-full bg-ink" />
      </RadixSlider.Track>
      <RadixSlider.Thumb
        aria-label={label}
        aria-valuetext={valueText}
        className="block size-3.5 rounded-full bg-ink ring-4 ring-card pointer-coarse:size-5"
      />
    </RadixSlider.Root>
  );
}
