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
        className="relative inline-flex h-4.5 w-7.5 shrink-0 items-center rounded-full border border-line-strong bg-raised transition-[background-color,border-color] duration-120 after:absolute after:-inset-2 not-disabled:hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-ink data-[state=checked]:bg-ink not-disabled:data-[state=checked]:hover:border-white not-disabled:data-[state=checked]:hover:bg-white pointer-coarse:h-6 pointer-coarse:w-10 forced-colors:data-[state=checked]:bg-[Highlight]"
      >
        <RadixSwitch.Thumb className="ml-0.5 size-3 rounded-full bg-ink-2 transition-transform duration-120 ease-snap data-[state=checked]:translate-x-3 data-[state=checked]:bg-canvas pointer-coarse:size-4.5 pointer-coarse:data-[state=checked]:translate-x-4 forced-colors:bg-[ButtonText] forced-colors:data-[state=checked]:bg-[HighlightText]" />
      </RadixSwitch.Root>
      <label
        htmlFor={id}
        className={cn(
          hideLabel ? "sr-only" : "text-sm",
          disabled ? "cursor-not-allowed text-ink-3" : "cursor-pointer",
        )}
      >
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
      className={cn(
        "group relative flex h-6 w-full cursor-pointer touch-none items-center select-none pointer-coarse:h-11",
        className,
      )}
    >
      <RadixSlider.Track className="relative h-0.75 w-full grow overflow-hidden rounded-full bg-line-strong group-hover:bg-white/20 forced-colors:border">
        <RadixSlider.Range className="absolute h-full bg-ink forced-colors:bg-[Highlight]" />
      </RadixSlider.Track>
      <RadixSlider.Thumb
        aria-label={label}
        aria-valuetext={valueText}
        className="block size-3.5 rounded-full border-2 border-canvas bg-ink shadow-[0_0_0_1px_var(--color-ink)] group-hover:bg-white pointer-coarse:size-6 forced-colors:bg-[Highlight]"
      />
    </RadixSlider.Root>
  );
}
