"use client";

import { cx } from "@/lib/cx";
import { useSeen } from "@/lib/motion";

/** Hairline that draws from the left as it comes into view. */
export function Rule({ className }: { className?: string }) {
  const [ref, seen] = useSeen<HTMLDivElement>("0px 0px -6% 0px");
  return <div ref={ref} aria-hidden className={cx("rule", className)} data-seen={seen || undefined} />;
}
