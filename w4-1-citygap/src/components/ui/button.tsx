import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "quiet" | "danger";
type Size = "sm" | "md" | "lg";

/* The clear borders are for high contrast mode, which paints them and drops the backgrounds. */
const VARIANTS: Record<Variant, string> = {
  primary: "border-transparent bg-ink text-on-ink hover:bg-ink/85 active:bg-ink",
  secondary: "border-rule-strong text-ink hover:bg-hover active:bg-pressed",
  quiet: "border-transparent text-ink-2 hover:bg-hover hover:text-ink active:bg-pressed",
  danger: "border-danger text-danger hover:bg-danger-wash",
};

const SIZES: Record<Size, string> = {
  sm: "h-7 gap-1.5 px-2.5 text-caption",
  md: "h-9 gap-2 px-3.5 text-body",
  lg: "h-11 gap-2 px-5 text-lead",
};

/** Grows the area a finger can hit to 44 px without changing how the control looks. */
const TOUCH_TARGET: Record<Size, string> = {
  sm: "pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-[9px]",
  md: "pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-[5px]",
  lg: "",
};

export function buttonClass({
  variant = "secondary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}): string {
  return cn(
    "relative inline-flex shrink-0 select-none items-center justify-center rounded-sm border font-medium whitespace-nowrap",
    "transition-colors duration-100 disabled:pointer-events-none disabled:opacity-45",
    "aria-disabled:pointer-events-none aria-disabled:opacity-45",
    VARIANTS[variant],
    SIZES[size],
    TOUCH_TARGET[size],
    className,
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />;
}

/** A button that reads as a link, on its own or inside a sentence. */
export function TextButton({ className, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={cn(
        "relative rounded-xs text-left underline decoration-rule-strong underline-offset-3",
        "transition-colors duration-100 hover:text-ink hover:decoration-ink",
        "after:absolute after:inset-x-0 after:-inset-y-1 pointer-coarse:after:-inset-y-3.5",
        className,
      )}
      {...props}
    />
  );
}

/** Square button for an icon. `label` is read out and shown as a tooltip. */
export function IconButton({
  label,
  className,
  size = "md",
  pressed,
  ...props
}: Omit<ComponentProps<"button">, "aria-label"> & {
  label: string;
  size?: "sm" | "md";
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-sm text-ink-2",
        "transition-colors duration-100 hover:bg-hover hover:text-ink active:bg-pressed",
        "aria-pressed:bg-ink aria-pressed:text-on-ink disabled:pointer-events-none disabled:opacity-45",
        "pointer-coarse:after:absolute",
        size === "sm"
          ? "size-7 pointer-coarse:after:-inset-2"
          : "size-9 pointer-coarse:after:-inset-1",
        className,
      )}
      {...props}
    />
  );
}
