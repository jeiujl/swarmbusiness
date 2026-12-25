import { cn } from "@/lib/cn";
import type { Decision } from "@/lib/types";
import { ARRIVAL, arriveAfter } from "./arrival";
import { DECISION_LOOK } from "./decision-look";

export interface DecisionStampProps {
  decision: Decision;
  /** `row` is 20px tall for tables. `large` is 44px with a double frame, for the verdict at the top of a request. */
  size?: "row" | "large";
  /** Plays the end of the arrival once: the stamp lands after the ticks. */
  arriving?: boolean;
  className?: string;
}

/** The engine's decision, as a stamp. The only all-caps text in the product. The large one has a stamp's double frame. */
export function DecisionStamp({ decision, size = "row", arriving = false, className }: DecisionStampProps) {
  const { icon: Icon, text, frame } = DECISION_LOOK[decision];
  const large = size === "large";
  return (
    <span
      className={cn(
        "figure inline-flex shrink-0 items-center border font-semibold",
        large ? "h-11 gap-2.5 rounded-md px-4 text-xl outline -outline-offset-4" : "h-5 gap-1.5 rounded-sm px-1.5 text-xs",
        text,
        frame,
        arriving && "arrive-stamp",
        className,
      )}
      style={arriving ? arriveAfter(ARRIVAL.stampAt) : undefined}
    >
      <Icon size={large ? 20 : 12} strokeWidth={large ? 2.25 : 2.5} aria-hidden />
      {/* Lends the stamp its baseline, so it lines up with the text beside it by its letters and not by its icon. */}
      <span className={cn("self-baseline", large ? "leading-10.5" : "leading-4.5")}>{decision}</span>
    </span>
  );
}
