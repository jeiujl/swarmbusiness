import Link from "next/link";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { IconComponent } from "./icon";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";
export type ButtonSize = "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  // The one orange key on a screen: the thing to press next.
  primary: "key-lip bg-hivis text-navy-950 hover:bg-hivis-bright",
  secondary: "border border-edge bg-field text-ink hover:bg-hover",
  quiet: "text-ink hover:bg-hover",
  danger: "border border-red-700 bg-white text-red-700 hover:bg-red-100",
};

const SIZE: Record<ButtonSize, string> = {
  md: "h-10 gap-2 px-4 text-lg pointer-coarse:h-11",
  lg: "h-14 gap-3 px-6 text-[1.4375rem] md:h-[3.625rem]",
};

const ICON: Record<ButtonSize, string> = { md: "size-4", lg: "size-5.5" };

interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconComponent;
}

function buttonClass(variant: ButtonVariant, size: ButtonSize, className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center rounded-md font-display leading-none font-semibold whitespace-nowrap select-none",
    "transition-colors duration-100 active:translate-y-px",
    "aria-disabled:opacity-60 aria-disabled:active:translate-y-0 disabled:opacity-50 disabled:active:translate-y-0",
    variant === "primary" && "font-bold",
    VARIANT[variant],
    SIZE[size],
    className,
  );
}

function BusyRing({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "animate-busy rounded-full border-2 border-current border-t-transparent",
        className,
      )}
    />
  );
}

export interface ButtonProps extends ButtonLook, ComponentProps<"button"> {
  /** Shows a ring in the icon slot and ignores presses, without losing keyboard focus. */
  busy?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  busy = false,
  type = "button",
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={busy ? (event: MouseEvent) => event.preventDefault() : onClick}
      {...rest}
    >
      {busy ? (
        <BusyRing className={ICON[size]} />
      ) : (
        Icon && <Icon aria-hidden="true" strokeWidth={2.4} className={cn("shrink-0", ICON[size])} />
      )}
      <Label>{children}</Label>
    </button>
  );
}

export interface ButtonLinkProps extends ButtonLook, ComponentProps<typeof Link> {}

/** Looks like a button, goes somewhere. */
export function ButtonLink({
  variant = "secondary",
  size = "md",
  icon: Icon,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {Icon && <Icon aria-hidden="true" strokeWidth={2.4} className={cn("shrink-0", ICON[size])} />}
      <Label>{children}</Label>
    </Link>
  );
}

/** Barlow sits high in its line box. One pixel down puts it level with the icon. */
function Label({ children }: { children: ReactNode }) {
  return <span className="-translate-y-px">{children}</span>;
}
