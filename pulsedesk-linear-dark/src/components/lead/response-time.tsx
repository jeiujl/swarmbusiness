"use client";

import { Dot } from "@/components/ui";
import { duration, latency } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { Lead, Tone } from "@/lib/types";
import { cn } from "@/lib/utils";

/** After this long without a reply, most callers have rung the next business. */
export const MISSED_AFTER_MS = 5 * 60_000;

export function responseTone(
  lead: Pick<Lead, "firstResponseMs" | "createdAt">,
  now: number,
): Extract<Tone, "answered" | "waiting" | "missed"> {
  if (lead.firstResponseMs !== null) {
    return lead.firstResponseMs <= MISSED_AFTER_MS ? "answered" : "missed";
  }
  return now - lead.createdAt < MISSED_AFTER_MS ? "waiting" : "missed";
}

const TEXT = {
  answered: "text-answered-ink",
  waiting: "text-waiting-ink",
  missed: "text-missed-ink",
} as const;

/** How long the lead waited for a first reply, or is still waiting. */
export function ResponseTime({ lead, className }: { lead: Lead; className?: string }) {
  const now = useNow();
  const tone = responseTone(lead, now);
  const replied = lead.firstResponseMs !== null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", className)}>
      <Dot tone={tone} />
      <span className={TEXT[tone]}>
        {!replied && "Waiting "}
        <span className="num">
          {replied ? latency(lead.firstResponseMs ?? 0) : duration(Math.max(1000, now - lead.createdAt))}
        </span>
      </span>
    </span>
  );
}
