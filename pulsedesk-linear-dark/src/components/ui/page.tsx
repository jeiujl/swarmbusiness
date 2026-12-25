import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Page frame. `wide` for boards and tables that need every pixel. */
export function Page({
  wide = false,
  className,
  ...props
}: ComponentProps<"div"> & { wide?: boolean }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-5 px-4 py-5 md:px-6 md:py-6",
        wide ? "max-w-none" : "max-w-6xl",
        className,
      )}
      {...props}
    />
  );
}

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  /** One sentence saying what this screen is for, only when the title does not. */
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-balance">{title}</h1>
        {description && <p className="mt-0.5 max-w-[68ch] text-base text-ink-2">{description}</p>}
      </div>
      {/* Centered on the title's line, and no taller than it, so no control moves the title. */}
      {actions && (
        <div className="-my-1.5 flex min-h-10 flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}

/** Nothing here yet: say why, and offer the next step. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {Icon && <Icon aria-hidden className="mb-3 size-5 text-ink-3" strokeWidth={1.75} />}
      <p className="text-base font-medium">{title}</p>
      {body && <p className="mt-1 max-w-[44ch] text-sm text-ink-2">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn("animate-shimmer rounded-md bg-white/6", className)}
      {...props}
    />
  );
}
