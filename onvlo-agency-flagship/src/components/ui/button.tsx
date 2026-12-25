import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

type Variant = "solid" | "line";

const variants: Record<Variant, string> = {
  /** The one action that finishes something: book, run, approve. One per view. */
  solid: "btn btn-solid",
  /** Everything else. */
  line: "btn btn-line",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = "solid", className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={cx(variants[variant], className)} {...rest} />;
}

interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: Variant;
  href: string;
}

/** A link that looks like a button. Use it for anchors and for leaving the site. */
export function ButtonLink({ variant = "solid", className, ...rest }: ButtonLinkProps) {
  return <a className={cx(variants[variant], className)} {...rest} />;
}
