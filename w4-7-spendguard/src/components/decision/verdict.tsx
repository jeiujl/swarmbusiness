import { cn } from "@/lib/cn";
import type { Decision } from "@/lib/types";
import { ConfidenceFigure } from "./confidence-figure";
import { DecisionStamp } from "./decision-stamp";

export interface VerdictProps {
  decision: Decision;
  /** 0 to 100, from `evaluation.confidence`. */
  confidence: number;
  /** `row` for tables, `large` for the top of a request. */
  size?: "row" | "large";
  /** Plays the end of the arrival once: the stamp lands and the figure appears with it. */
  arriving?: boolean;
  className?: string;
}

/**
 * The stamp with its confidence, as they always appear together. In a table the stamps differ in width, so each gets
 * the room of the widest and the figures line up in a column.
 */
export function Verdict({ decision, confidence, size = "row", arriving, className }: VerdictProps) {
  const large = size === "large";
  return (
    <span className={cn("inline-flex", large ? "flex-wrap items-center gap-x-4 gap-y-2" : "items-baseline gap-2", className)}>
      <span className={large ? undefined : "min-w-20.5"}>
        <DecisionStamp decision={decision} size={size} arriving={arriving} />
      </span>
      <ConfidenceFigure
        value={confidence}
        size={size}
        arriving={arriving}
        className={large ? undefined : "min-w-[4ch] text-right"}
      />
    </span>
  );
}
