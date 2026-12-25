import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Lamp } from "./lamp";

export interface EmptyStateProps {
  /** What would be here: "No callbacks waiting". */
  title: string;
  /** How it gets here, or how to get it back. */
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** An empty list, lane or search. Works on paper and on the console. */
export function EmptyState({ title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex gap-3 px-4 py-6", className)}>
      <Lamp tone="off" className="mt-1" />
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold">{title}</p>
        <p className="mt-1 max-w-[52ch] text-muted">{children}</p>
        {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
