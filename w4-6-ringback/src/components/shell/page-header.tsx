import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface PageHeaderProps {
  title: ReactNode;
  /** One supporting sentence. */
  description?: ReactNode;
  /** Buttons or controls. They wrap underneath on a phone and share the width. */
  actions?: ReactNode;
  className?: string;
}

/** The top of every screen. Holds the page's only h1. */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "mb-4 flex flex-col gap-x-8 gap-y-4 md:mb-5 lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="max-w-[21em] text-3xl md:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-[62ch] text-md text-muted">{description}</p>}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-md:*:grow">{actions}</div>
      )}
    </header>
  );
}
