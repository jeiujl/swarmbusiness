import { cn } from "@/lib/cn";

export interface RiskMeterProps {
  /** 0 to 100, from `evaluation.risk`. */
  risk: number;
  /** `row` is a short bar with its figure. `large` stretches to its container and says what the figure is. */
  size?: "row" | "large";
  className?: string;
}

/** The risk points of the checks that triggered, out of 100. In ink, because risk is not itself a decision. */
export function RiskMeter({ risk, size = "row", className }: RiskMeterProps) {
  const large = size === "large";
  return (
    <span className={cn("items-baseline gap-2", large ? "flex w-full" : "inline-flex", className)}>
      {large ? <span className="shrink-0 text-sm text-ink-2">Risk</span> : <span className="sr-only">Risk </span>}
      <span
        aria-hidden
        className={cn(
          "relative h-1 self-center overflow-hidden rounded-sm bg-sheet-3 forced-colors:outline",
          large ? "flex-1" : "w-14",
        )}
      >
        <span className="mark-fill absolute inset-y-0 left-0 bg-ink-2" style={{ width: `${risk}%` }} />
      </span>
      <span className={cn("figure text-right text-sm", large ? "text-ink" : "min-w-[3ch] text-ink-2")}>
        {risk}
        {large ? <span className="font-sans text-ink-2"> of 100</span> : <span className="sr-only"> of 100</span>}
      </span>
    </span>
  );
}
