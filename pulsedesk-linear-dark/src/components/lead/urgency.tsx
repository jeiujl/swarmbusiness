import type { Urgency } from "@/lib/types";
import { cn } from "@/lib/utils";

export const URGENCY_LABELS: Record<Urgency, string> = {
  now: "Urgent",
  this_week: "This week",
  flexible: "Flexible",
};

const BARS = [
  { x: 1.5, y: 8, height: 4 },
  { x: 5.5, y: 5, height: 7 },
  { x: 9.5, y: 2, height: 10 },
];

/** Bars fill up with urgency. The top step is a solid mark, so it is found without reading. */
export function UrgencyMark({
  urgency,
  showLabel = false,
  className,
}: {
  urgency: Urgency;
  /** Otherwise the word is only read out. */
  showLabel?: boolean;
  className?: string;
}) {
  const filled = urgency === "this_week" ? 2 : 1;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-sm", className)}>
      <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0">
        {urgency === "now" ? (
          <>
            <rect x={0.5} y={0.5} width={13} height={13} rx={3} className="fill-ink" />
            <path
              d="M7 3.6v3.9M7 10.2v.05"
              className="stroke-canvas"
              strokeWidth={1.75}
              strokeLinecap="round"
            />
          </>
        ) : (
          BARS.map((bar, i) => (
            <rect
              key={bar.x}
              {...bar}
              width={3}
              rx={1}
              className={i < filled ? "fill-ink-2" : "fill-line-strong"}
            />
          ))
        )}
      </svg>
      <span className={showLabel ? undefined : "sr-only"}>{URGENCY_LABELS[urgency]}</span>
    </span>
  );
}
