import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

/** A section that opens in place. Built on details, so it works without JavaScript. */
export function Disclosure({
  title,
  children,
  defaultOpen,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  return (
    <details open={defaultOpen} className={cn("group border-y", className)}>
      <summary className="flex min-h-10 list-none items-center gap-2 text-body font-medium transition-colors duration-100 hover:bg-hover pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          size={14}
          aria-hidden="true"
          className="text-ink-3 transition-transform duration-150 group-open:rotate-90"
        />
        {title}
      </summary>
      <div className="pb-4 pl-5.5">{children}</div>
    </details>
  );
}
