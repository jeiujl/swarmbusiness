"use client";

import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import type { ButtonSize } from "./button";
import type { Side } from "./place-popover";
import { Tooltip } from "./tooltip";

export interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label" | "children"> {
  icon: LucideIcon;
  /** What the button does. It is the accessible name and the tooltip. */
  label: string;
  size?: ButtonSize;
  tooltipSide?: Side;
}

/** A button with only an icon. Use it for close, clear and menus, and prefer a Button with words elsewhere. */
export function IconButton({
  icon: Icon,
  label,
  size = "md",
  tooltipSide,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  return (
    <Tooltip content={label} side={tooltipSide} silent>
      <button
        type={type}
        aria-label={label}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-md text-ink-2 transition-colors duration-150",
          "hover:bg-sheet-2 hover:text-ink active:bg-sheet-3",
          "disabled:text-ink-3 disabled:hover:bg-transparent disabled:hover:text-ink-3",
          "max-lg:size-11 pointer-coarse:size-11",
          size === "sm" ? "size-7" : "size-9",
          className,
        )}
        {...rest}
      >
        <Icon size={size === "sm" ? 14 : 16} strokeWidth={2} aria-hidden />
      </button>
    </Tooltip>
  );
}
