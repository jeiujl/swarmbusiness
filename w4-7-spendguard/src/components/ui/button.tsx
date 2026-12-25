import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * `primary` is the one main action of a screen, in ink. `approve` and `deny` are only for deciding a purchase,
 * because color means a decision here. Everything else is `secondary` or `ghost`.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "approve" | "deny";

/** `md` for forms and footers, `sm` for toolbars and rows. Both grow to 44px tall on phones and touch screens. */
export type ButtonSize = "sm" | "md";

const SHAPE =
  "inline-flex shrink-0 select-none items-center justify-center rounded-md border font-medium whitespace-nowrap " +
  "transition-colors duration-150 max-lg:min-h-11 pointer-coarse:min-h-11";

const SIZE: Record<ButtonSize, string> = {
  sm: "h-7 gap-1.5 px-2.5 text-sm",
  md: "h-9 gap-2 px-3.5 text-base",
};

const VARIANT: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-ink text-ink-inverse hover:bg-ink/88 active:bg-ink/76",
  secondary: "border-control text-ink hover:bg-sheet-2 active:bg-sheet-3",
  ghost: "border-transparent text-ink-2 hover:bg-sheet-2 hover:text-ink active:bg-sheet-3",
  approve: "border-transparent bg-approve-solid text-white hover:bg-approve-solid-hover active:bg-approve-solid-hover/85",
  deny: "border-transparent bg-deny-solid text-white hover:bg-deny-solid-hover active:bg-deny-solid-hover/85",
};

const DISABLED =
  "disabled:border-line disabled:bg-sheet-2 disabled:text-ink-3 disabled:hover:bg-sheet-2 disabled:hover:text-ink-3";

export interface ButtonLook {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function buttonClass({ variant = "secondary", size = "md" }: ButtonLook = {}): string {
  return cn(SHAPE, SIZE[size], VARIANT[variant]);
}

interface ButtonContent extends ButtonLook {
  /** Shown before the label. */
  icon?: LucideIcon;
  /** Shown after the label: a chevron on a button that opens a menu. */
  trailingIcon?: LucideIcon;
}

export interface ButtonProps extends ButtonContent, ComponentProps<"button"> {}

export function Button({ variant, size, icon, trailingIcon, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonClass({ variant, size }), DISABLED, className)} {...rest}>
      <Content icon={icon} trailingIcon={trailingIcon} size={size}>
        {children}
      </Content>
    </button>
  );
}

export interface ButtonLinkProps extends ButtonContent, ComponentProps<typeof Link> {}

/** Looks like a button, goes somewhere. Use it for navigation, and Button for everything that changes something. */
export function ButtonLink({ variant, size, icon, trailingIcon, className, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClass({ variant, size }), className)} {...rest}>
      <Content icon={icon} trailingIcon={trailingIcon} size={size}>
        {children}
      </Content>
    </Link>
  );
}

type ContentProps = Omit<ButtonContent, "variant"> & { children?: ReactNode };

function Content({ icon: Icon, trailingIcon: TrailingIcon, size, children }: ContentProps) {
  const pixels = size === "sm" ? 14 : 16;
  return (
    <>
      {Icon ? <Icon size={pixels} strokeWidth={2} aria-hidden className="-ml-0.5 shrink-0" /> : null}
      {children}
      {TrailingIcon ? (
        <TrailingIcon size={pixels} strokeWidth={2} aria-hidden className="-mr-0.5 shrink-0 opacity-70" />
      ) : null}
    </>
  );
}
