import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

/** One block of facts beside the conversation. Hairlines between blocks come from the column. */
export function Section({
  title,
  actions,
  className,
  children,
}: {
  title: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn("flex min-w-0 flex-col gap-2 px-4 py-4 md:px-5", className)}
    >
      <div
        className={cn(
          "flex min-h-7 items-center justify-between gap-3",
          actions && "pointer-coarse:min-h-10",
        )}
      >
        <h2 id={headingId} className="min-w-0 text-sm font-semibold">
          {title}
        </h2>
        {actions && <div className="-mr-2 flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
