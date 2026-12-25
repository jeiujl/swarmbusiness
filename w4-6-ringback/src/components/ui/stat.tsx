import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface StatProps {
  /** Already formatted: "$17,175", "31", "8 s". */
  value: ReactNode;
  /** Finishes the sentence the figure starts: "recovered in the last 30 days". */
  label: ReactNode;
  /** A second, quieter line: "24 of them after hours". */
  detail?: ReactNode;
  size?: "md" | "lg";
  className?: string;
}

/** One figure and the words that finish its sentence. No box, no icon, no trend arrow. */
export function Stat({ value, label, detail, size = "md", className }: StatProps) {
  return (
    <div className={className}>
      <p
        className={cn(
          "font-display leading-none font-bold tabular-nums",
          size === "lg" ? "text-4xl md:text-5xl" : "text-3xl",
        )}
      >
        {value}
      </p>
      <p className={cn("mt-1.5 text-ink", size === "lg" ? "text-md" : "text-base")}>{label}</p>
      {detail && <p className="mt-0.5 text-sm text-muted">{detail}</p>}
    </div>
  );
}

export interface StatRowProps {
  /** Two to four Stats. */
  children: ReactNode;
  className?: string;
}

/**
 * Stats side by side with a rule between them. They stack when the box they sit in is narrow, and a
 * long figure takes the room it needs from its neighbours.
 */
export function StatRow({ children, className }: StatRowProps) {
  return (
    <div className={cn("@container", className)}>
      <div className="flex flex-col gap-4 @lg:flex-row @lg:gap-0 @lg:divide-x @lg:divide-line @lg:*:flex-1 @lg:*:px-5 @lg:*:first:pl-0 @lg:*:last:pr-0">
        {children}
      </div>
    </div>
  );
}
