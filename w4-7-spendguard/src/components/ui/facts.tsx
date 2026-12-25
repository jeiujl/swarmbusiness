import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Label and value pairs about one thing: vendor, agent, category, submitted. Labels line up in a column. */
export function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("grid grid-cols-[max-content_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-sm", className)}>{children}</dl>;
}

export interface FactProps {
  label: string;
  children: ReactNode;
  /** For an amount, a time, an id or a hash. */
  figure?: boolean;
}

export function Fact({ label, children, figure = false }: FactProps) {
  return (
    <>
      <dt className="text-ink-2">{label}</dt>
      <dd className={cn("min-w-0 wrap-anywhere", figure && "figure")}>{children}</dd>
    </>
  );
}
