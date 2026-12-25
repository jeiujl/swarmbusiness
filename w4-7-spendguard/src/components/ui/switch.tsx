"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export interface SwitchProps extends Omit<ComponentProps<"input">, "type" | "role" | "checked" | "onChange" | "size"> {
  /** Names the setting, not its state: "Light panels". */
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Keeps the label for screen readers only, for example beside a rule's own heading. */
  hideLabel?: boolean;
  className?: string;
}

/**
 * Without words beside it the switch is a small target. This lets a finger hit 44px around it while it still lines up
 * with the edge of what it sits in.
 */
const REACH =
  "relative before:absolute before:-inset-1 max-lg:before:-inset-x-2 max-lg:before:-inset-y-3.5 " +
  "pointer-coarse:before:-inset-x-2 pointer-coarse:before:-inset-y-3.5";

/** Turns a setting on or off at once. On is solid ink, never green: green means a purchase was approved. */
export function Switch({ label, checked, onCheckedChange, hideLabel = false, disabled, className, ...rest }: SwitchProps) {
  return (
    <label
      className={cn(
        "group inline-flex shrink-0 items-center gap-2 text-sm",
        hideLabel ? REACH : "max-lg:min-h-11 pointer-coarse:min-h-11",
        disabled ? "cursor-not-allowed text-ink-3" : "cursor-pointer",
        className,
      )}
    >
      <span className="relative inline-flex h-4 w-7 shrink-0">
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className={cn(
            "peer size-full cursor-[inherit] appearance-none rounded-md border border-control transition-colors duration-150",
            "group-hover:border-ink-2 checked:border-ink checked:bg-ink checked:group-hover:border-ink",
            "disabled:border-line disabled:group-hover:border-line disabled:checked:border-line disabled:checked:bg-sheet-3",
          )}
          {...rest}
        />
        <span
          aria-hidden
          className={cn(
            "mark-fill pointer-events-none absolute top-[3px] left-[3px] h-2.5 w-2.5 rounded-sm bg-control",
            "transition-[translate,background-color] duration-150",
            "peer-checked:translate-x-3 peer-checked:bg-ink-inverse peer-disabled:bg-line-strong",
          )}
        />
      </span>
      <span className={hideLabel ? "sr-only" : undefined}>{label}</span>
    </label>
  );
}
