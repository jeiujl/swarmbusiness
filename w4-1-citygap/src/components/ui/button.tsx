import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "quiet" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-on-ink hover:bg-ink-2 active:bg-ink",
  secondary: "border border-rule-strong text-ink hover:bg-hover active:bg-pressed",
  quiet: "text-ink-2 hover:bg-hover hover:text-ink active:bg-pressed",
  danger: "border border-danger text-danger hover:bg-danger-wash",
};

const SIZES: Record<Size, string> = {
  sm: "h-7 gap-1.5 px-2.5 text-caption",
  md: "h-9 gap-2 px-3.5 text-body",
  lg: "h-11 gap-2 px-5 text-lead",
};

export function buttonClass({
  variant = "secondary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}): string {
  return cn(
    "inline-flex shrink-0 select-none items-center justify-center rounded-sm font-medium whitespace-nowrap",
    "transition-colors duration-100 disabled:pointer-events-none disabled:opacity-45",
    VARIANTS[variant],
    SIZES[size],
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
        "inline-flex shrink-0 items-center justify-center rounded-sm text-ink-2",
        "transition-colors duration-100 hover:bg-hover hover:text-ink active:bg-pressed",
        "aria-pressed:bg-ink aria-pressed:text-on-ink disabled:pointer-events-none disabled:opacity-45",
        size === "sm" ? "size-7" : "size-9",
        className,
      )}
      {...props}
    />
  );
}
