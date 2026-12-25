import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/money";
import { ARRIVAL, arriveAfter } from "./arrival";

export interface ConfidenceFigureProps {
  /** 0 to 100, from `evaluation.confidence`. */
  value: number;
  /** `row` sits beside a stamp in a table. `large` is the one 40px figure in the product. */
  size?: "row" | "large";
  /** Appears together with the stamp. */
  arriving?: boolean;
  className?: string;
}

/** How well the evidence supports deciding without a person. In ink: the stamp beside it carries the color. */
export function ConfidenceFigure({ value, size = "row", arriving = false, className }: ConfidenceFigureProps) {
  const style = arriving ? arriveAfter(ARRIVAL.stampAt) : undefined;
  if (size === "row") {
    return (
      <span className={cn("figure text-sm text-ink-2", arriving && "arrive-fade", className)} style={style}>
        {formatPercent(value)}
        <span className="sr-only"> confidence</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-baseline gap-2", arriving && "arrive-fade", className)} style={style}>
      <span className="figure text-3xl font-semibold tracking-tight">{formatPercent(value)}</span>
      <span className="text-sm text-ink-2">confidence</span>
    </span>
  );
}
