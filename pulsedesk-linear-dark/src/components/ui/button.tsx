"use client";

import type { LucideIcon } from "lucide-react";
import { Slot } from "radix-ui";
import { Children, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Kbd, ariaShortcut } from "./kbd";
import { Tooltip } from "./tooltip";

const VARIANTS = {
  /** One per view: the action the screen exists for. */
  primary:
    "bg-ink text-canvas not-disabled:hover:bg-white not-disabled:active:bg-ink/80 disabled:bg-raised disabled:text-ink-3 forced-colors:border",
  secondary:
    "border bg-raised text-ink not-disabled:hover:border-line-strong not-disabled:hover:bg-raised-hover not-disabled:active:bg-raised disabled:bg-transparent disabled:text-ink-3",
  ghost:
    "text-ink-2 not-disabled:hover:bg-hover not-disabled:hover:text-ink not-disabled:active:bg-selected disabled:text-ink-3",
  danger:
    "border border-missed/35 text-missed-ink not-disabled:hover:border-missed/60 not-disabled:hover:bg-missed/10 not-disabled:active:bg-missed/20 disabled:border-line disabled:text-ink-3",
} as const;

/** On at once, off gently: the control answers the pointer without flicker. */
const FEEDBACK =
  "transition-[color,background-color,border-color] duration-120 ease-snap hover:duration-0";

/** Taller on touch screens, where the target has to fit a thumb. */
const SIZES = {
  sm: "h-7 gap-1.5 px-2 text-xs pointer-coarse:h-10 pointer-coarse:px-3",
  md: "h-8 gap-2 px-3 text-sm pointer-coarse:h-10",
  lg: "h-10 gap-2 px-4 text-base pointer-coarse:h-11",
} as const;

/** Plain words can be cut short with an ellipsis. Anything richer lays itself out. */
function isText(children: ReactNode): boolean {
  return Children.toArray(children).every(
    (child) => typeof child === "string" || typeof child === "number",
  );
}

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
        "inline-flex max-w-full shrink-0 items-center justify-center rounded-md font-medium whitespace-nowrap select-none disabled:cursor-not-allowed",
        FEEDBACK,
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />}
      <Slot.Slottable>
        {!asChild && isText(children) ? <span className="truncate">{children}</span> : children}
      </Slot.Slottable>
      {hotkey && <Kbd keys={hotkey} inverse={variant === "primary"} />}
    </Component>
  );
}

const ICON_SIZES = {
  sm: "size-7 pointer-coarse:size-10",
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
          "inline-flex shrink-0 items-center justify-center rounded-md text-ink-2 not-disabled:hover:bg-hover not-disabled:hover:text-ink not-disabled:active:bg-selected disabled:cursor-not-allowed disabled:text-ink-4 data-[state=open]:bg-selected data-[state=open]:text-ink",
          FEEDBACK,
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
