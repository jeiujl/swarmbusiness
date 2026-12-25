import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface EmptyStateProps {
  /** What is missing, plainly: "Nothing is waiting for review". */
  title: string;
  /** What will appear here and what to do about it. */
  children?: ReactNode;
  /** One button or link. */
  action?: ReactNode;
  className?: string;
}

/** Fills a pane that has nothing to show. It reads like the first line of the list that will replace it. */
export function EmptyState({ title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn("px-gutter py-6", className)}>
      <p className="text-base font-medium">{title}</p>
      {children ? <div className="mt-1 max-w-[60ch] text-sm text-ink-2">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
