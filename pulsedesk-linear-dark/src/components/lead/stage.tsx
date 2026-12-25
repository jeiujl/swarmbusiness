"use client";

import { useVertical } from "@/lib/store";
import type { StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How much of the circle is filled as a lead moves along the board. */
const FILL: Partial<Record<StageKey, number>> = { qualified: 0.25, booked: 0.5, quoted: 0.75 };

/**
 * Progress glyph. A dashed ring nobody has worked yet fills up as the lead gets
 * closer to paid work, and ends in a solid check or a cross.
 */
export function StageIcon({ stage, className }: { stage: StageKey; className?: string }) {
  const fill = FILL[stage];
  return (
    <svg
      aria-hidden
      viewBox="0 0 14 14"
      fill="none"
      strokeWidth={1.5}
      className={cn("size-3.5 shrink-0", stage === "lost" ? "text-ink-3" : "text-ink-2", className)}
    >
      {stage === "won" ? (
        <circle cx={7} cy={7} r={6.5} className="fill-ink" />
      ) : (
        <circle
          cx={7}
          cy={7}
          r={5.75}
          stroke="currentColor"
          pathLength={20}
          strokeDasharray={stage === "new" ? "1.2 0.8" : undefined}
        />
      )}
      {fill && (
        <circle
          cx={7}
          cy={7}
          r={2}
          stroke="currentColor"
          strokeWidth={4}
          pathLength={1}
          strokeDasharray={`${fill} 1`}
          transform="rotate(-90 7 7)"
        />
      )}
      {stage === "won" && (
        <path
          d="M4.25 7.25 6.2 9.2l3.6-4.1"
          pathLength={1}
          strokeDasharray={1}
          stroke="var(--color-canvas)"
          strokeLinecap="round"
          strokeLinejoin="round"
          data-check
        />
      )}
      {stage === "lost" && (
        <path d="m5.1 5.1 3.8 3.8m0-3.8L5.1 8.9" stroke="currentColor" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Stage in the words this trade uses. */
export function StageBadge({ stage, className }: { stage: StageKey; className?: string }) {
  const { stageLabels } = useVertical();
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-sm whitespace-nowrap", className)}>
      <StageIcon stage={stage} />
      <span className="truncate">{stageLabels[stage]}</span>
    </span>
  );
}
