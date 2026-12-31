"use client";

import clsx from "clsx";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Tooltip } from "./tooltip";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";
export type ButtonSize = "sm" | "md";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/88 active:bg-ink forced-colors:border",
  secondary: "border border-line-2 bg-paper text-ink hover:border-edge hover:bg-desk active:bg-well",
  // is-quiet: rows of answers move these together, because nothing is drawn around them.
  quiet: "is-quiet text-ink-2 hover:bg-well hover:text-ink active:bg-line",
  danger: "border border-stop-line bg-paper text-stop hover:bg-stop-wash active:bg-stop-line/60",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-7 gap-1.5 px-2.5 text-small touch:h-10 touch:px-3",
  md: "h-9 gap-2 px-3.5 text-body touch:h-10",
};

/** Looks and behaves the same for the real thing and for aria-disabled, which keeps focus. */
const OFF =
  "disabled:pointer-events-none disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45";

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  className?: string,
) {
  return clsx(
    "inline-flex shrink-0 items-center justify-center rounded-control font-medium whitespace-nowrap",
    "transition-colors duration-150 select-none print:hidden",
    OFF,
    VARIANT[variant],
    SIZE[size],
    className,
  );
}

/** Turns while something runs. Pair it with words: motion can be switched off. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden="true" className={clsx("size-4 shrink-0 animate-spin", className)} />;
}

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** A lucide icon element. Decorative: the label carries the meaning. */
  icon?: ReactNode;
  /** Something is running. Shows a spinner, ignores clicks and keeps focus where it is. */
  busy?: boolean;
}

export function Button({
  variant,
  size,
  icon,
  busy = false,
  className,
  children,
  type = "button",
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      className={buttonClass(variant, size, clsx(busy && "cursor-progress", className))}
      {...props}
    >
      {busy ? <Spinner className={size === "sm" ? "size-3.5" : undefined} /> : icon}
      {children}
    </button>
  );
}

/** A link that looks like a button, for actions that are really a change of page. */
export function LinkButton({
  variant,
  size,
  icon,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & Pick<ButtonProps, "variant" | "size" | "icon">) {
  return (
    <Link className={buttonClass(variant, size, className)} {...props}>
      {icon}
      {children}
    </Link>
  );
}

/** Icon-only button. The label is its name, and shows on hover and focus. */
export function IconButton({
  label,
  icon,
  keys,
  size = "md",
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<"button">, "aria-label" | "title"> & {
  label: string;
  icon: ReactNode;
  /** Shortcut shown beside the label: "mod+k". */
  keys?: string;
  /** sm fits the rows of a dense list. Fingers get the full size either way. */
  size?: "sm" | "md";
}) {
  return (
    <Tooltip text={label} keys={keys}>
      <button
        type={type}
        aria-label={label}
        className={clsx(
          "inline-flex shrink-0 items-center justify-center rounded-control text-ink-2 touch:size-10",
          size === "sm" ? "size-7" : "size-8",
          "transition-colors duration-150 hover:bg-well hover:text-ink active:bg-line print:hidden",
          OFF,
          className,
        )}
        {...props}
      >
        {icon}
      </button>
    </Tooltip>
  );
}
