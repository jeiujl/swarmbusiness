import type { ReactNode } from "react";
import { cn } from "./cn";

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-xs border border-rule-strong px-1 font-sans text-micro font-medium text-ink-2",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
