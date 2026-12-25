import clsx from "clsx";
import type { ReactNode } from "react";

/**
 * The contractor's own words. They are always set in serif and OrderDesk's are
 * always set in sans, so raw text and interpretation never blur together.
 */
export function Quoted({
  title,
  children,
  className,
}: {
  /** All of the words, where there may not be room to show them. */
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <q title={title} className={clsx("font-serif text-ink-2 before:content-none after:content-none", className)}>
      {children}
    </q>
  );
}
