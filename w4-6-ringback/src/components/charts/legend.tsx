import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface LegendItem {
  label: string;
  fill: string;
}

export interface LegendProps {
  items: readonly LegendItem[];
  /** Anything that is not a colour, such as what an outline means. */
  children?: ReactNode;
  className?: string;
}

/** What the colours mean. Needed from two series up; a chart of one thing has its title for that. */
export function Legend({ items, children, className }: LegendProps) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-sm", className)}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <Swatch fill={item.fill} />
          {item.label}
        </li>
      ))}
      {children}
    </ul>
  );
}

/** A small block of a mark's colour, for a legend or a tooltip. */
export function Swatch({ fill, className }: { fill: string; className?: string }) {
  return (
    <svg aria-hidden="true" width="10" height="10" className={className ?? "shrink-0"}>
      <rect width="10" height="10" rx="2" fill={fill} />
    </svg>
  );
}
