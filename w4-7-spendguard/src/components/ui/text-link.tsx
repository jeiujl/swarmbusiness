import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Links are ink with a quiet underline, because color means a decision. Also for a plain <a>. */
export const TEXT_LINK =
  "rounded-sm underline decoration-line-strong decoration-1 underline-offset-3 transition-colors duration-150 " +
  "hover:decoration-ink";

/** A link inside a sentence or a list of facts. */
export function TextLink({ className, ...rest }: ComponentProps<typeof Link>) {
  return <Link className={cn(TEXT_LINK, className)} {...rest} />;
}
