"use client";

import { useVertical } from "@/lib/store";
import type { StageKey } from "@/lib/types";
import { cn } from "@/lib/utils";

/** How much of the circle is filled as a lead moves along the board. */
const FILL: Record<StageKey, number> = {
  new: 0,
  qualified: 0.25,
  booked: 0.5,
  quoted: 0.75,
  won: 1,
  lost: 0,
};

/** Progress glyph: an empty ring fills up as the lead gets closer to paying work. */
export function StageIcon({ stage, className }: { stage: StageKey; className?: string }) {
  const circumference = 2 * Math.PI * 2;
  return (
    <svg
      aria-hidden
      viewBox="0 0 14 14"
      className={cn("size-3.5 shrink-0", stage === "lost" ? "text-ink-3" : "text-ink-2", className)}
    >
      <circle
        cx={7}
        cy={7}
        r={5.75}
        fill={stage === "won" ? "var(--color-ink)" : "none"}
        stroke={stage === "won" ? "var(--color-ink)" : "currentColor"}
        strokeWidth={1.5}
        strokeDasharray={stage === "new" ? "2.2 1.4" : undefined}
      />
      {FILL[stage] > 0 && FILL[stage] < 1 && (
        <circle
          cx={7}
          cy={7}
          r={2}
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
          strokeDasharray={`${circumference * FILL[stage]} ${circumference}`}
          transform="rotate(-90 7 7)"
        />
      )}
      {stage === "won" && (
        <path
          d="M4.4 7.2 6.2 9l3.4-3.8"
          fill="none"
          stroke="var(--color-canvas)"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {stage === "lost" && (
        <path
          d="m5.2 5.2 3.6 3.6m0-3.6L5.2 8.8"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/** Stage in the words this trade uses. */
export function StageBadge({ stage, className }: { stage: StageKey; className?: string }) {
  const { stageLabels } = useVertical();
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", className)}>
      <StageIcon stage={stage} />
      {stageLabels[stage]}
    </span>
  );
}
