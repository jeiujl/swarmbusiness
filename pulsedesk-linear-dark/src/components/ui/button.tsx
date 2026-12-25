"use client";

import type { LucideIcon } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Kbd, ariaShortcut } from "./kbd";
import { Tooltip } from "./tooltip";

const VARIANTS = {
  /** One per view: the action the screen exists for. */
  primary: "bg-ink text-canvas hover:bg-white active:bg-ink-2 disabled:bg-raised disabled:text-ink-3",
  secondary:
    "border bg-raised text-ink hover:border-line-strong active:bg-card disabled:text-ink-3 disabled:hover:border-line",
  ghost: "text-ink-2 hover:bg-hover hover:text-ink active:bg-selected disabled:text-ink-3 disabled:hover:bg-transparent",
  danger:
    "border border-missed/35 text-missed-ink hover:border-missed/60 hover:bg-missed/10 disabled:text-ink-3 disabled:border-line",
} as const;

/** Taller on touch screens, where the target has to fit a thumb. */
const SIZES = {
  sm: "h-7 gap-1.5 px-2 text-xs pointer-coarse:h-9 pointer-coarse:px-3",
  md: "h-8 gap-2 px-3 text-sm pointer-coarse:h-10",
  lg: "h-10 gap-2 px-4 text-base pointer-coarse:h-11",
} as const;

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  icon?: LucideIcon;
  /** Shows the key. Registering it with useHotkeys is the caller's job. */
  hotkey?: string;
  /** Style the child (usually a Link) instead of rendering a button. */
  asChild?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  hotkey,
  asChild = false,
  className,
  children,
  type,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      type={asChild ? undefined : (type ?? "button")}
      aria-keyshortcuts={ariaShortcut(hotkey)}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap select-none disabled:cursor-not-allowed",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />}
      <Slot.Slottable>{children}</Slot.Slottable>
      {hotkey && <Kbd keys={hotkey} inverse={variant === "primary"} />}
    </Component>
  );
}

const ICON_SIZES = {
  sm: "size-7 pointer-coarse:size-9",
  md: "size-8 pointer-coarse:size-10",
} as const;

/** A button with no visible text. The label is read out and shown as a tooltip. */
export function IconButton({
  icon: Icon,
  label,
  hotkey,
  size = "md",
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "children"> & {
  icon: LucideIcon;
  label: string;
  hotkey?: string;
  size?: keyof typeof ICON_SIZES;
}) {
  return (
    <Tooltip content={label} hotkey={hotkey}>
      <button
        type={type}
        aria-label={label}
        aria-keyshortcuts={ariaShortcut(hotkey)}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-md text-ink-2 hover:bg-hover hover:text-ink active:bg-selected disabled:cursor-not-allowed disabled:text-ink-4 disabled:hover:bg-transparent",
          ICON_SIZES[size],
          className,
        )}
        {...props}
      >
        <Icon aria-hidden className="size-4" strokeWidth={1.75} />
      </button>
    </Tooltip>
  );
}
