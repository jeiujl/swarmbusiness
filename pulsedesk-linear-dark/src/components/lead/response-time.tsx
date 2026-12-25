"use client";

import { Dot } from "@/components/ui";
import { duration, latency } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { Lead, Tone } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A first reply that takes longer than this counts as late. */
export const MISSED_AFTER_MS = 5 * 60_000;

type ResponseTone = Extract<Tone, "answered" | "waiting" | "missed">;

export function responseTone(
  lead: Pick<Lead, "firstResponseMs" | "createdAt">,
  now: number,
): ResponseTone {
  if (lead.firstResponseMs !== null) {
    return lead.firstResponseMs <= MISSED_AFTER_MS ? "answered" : "missed";
  }
  return now - lead.createdAt < MISSED_AFTER_MS ? "waiting" : "missed";
}

const TEXT: Record<ResponseTone, string> = {
  answered: "text-answered-ink",
  waiting: "text-waiting-ink",
  missed: "text-missed-ink",
};

const LINE = "inline-flex items-baseline gap-1.5 text-sm whitespace-nowrap";

const MINUTE = 60_000;
const DAY = 86_400_000;

/** The clock ticks every ten seconds, so past a minute the seconds would be made up. */
function waitLabel(ms: number): string {
  const unit = ms < MINUTE ? 1000 : ms < DAY ? MINUTE : DAY;
  return duration(Math.max(1000, ms - (ms % unit)));
}

/** Only leads still waiting listen to the clock, so a long list stays quiet. */
function Waiting({ lead, className }: { lead: Lead; className?: string }) {
  const now = useNow();
  const tone = responseTone(lead, now);
  return (
    <span className={cn(LINE, className)}>
      <Dot tone={tone} className="self-center" />
      <span className={TEXT[tone]}>
        Waiting <span className="num">{waitLabel(now - lead.createdAt)}</span>
      </span>
    </span>
  );
}

/** How long the lead waited for a first reply, or is still waiting. */
export function ResponseTime({ lead, className }: { lead: Lead; className?: string }) {
  if (lead.firstResponseMs === null) return <Waiting lead={lead} className={className} />;
  const tone = responseTone(lead, lead.createdAt);
  return (
    <span className={cn(LINE, className)}>
      <Dot tone={tone} className="self-center" />
      <span className="sr-only">{tone === "answered" ? "Answered in" : "Answered late, after"} </span>
      <span className={cn("num", TEXT[tone])}>{latency(lead.firstResponseMs)}</span>
    </span>
  );
}
