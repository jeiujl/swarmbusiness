"use client";

import { CalendarClock } from "lucide-react";
import { memo } from "react";
import { LeadValue, NeedsPerson, ResponseTime, UrgencyMark, visitLabel } from "@/components/lead";
import { useNow } from "@/lib/hooks";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";

function VisitLine({ at }: { at: number }) {
  const now = useNow();
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-2">
      <CalendarClock aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
      <span className="sr-only">Booked for </span>
      <span className="truncate">{visitLabel(at, now)}</span>
    </span>
  );
}

/** What it is worth, or in a few words why that is nothing. */
function Worth({ lead }: { lead: Lead }) {
  if (lead.value > 0) return <LeadValue lead={lead} className="contents" />;
  const why = lead.stage === "lost" && lead.lostReason ? { valueNote: lead.lostReason } : lead;
  return <LeadValue lead={{ ...why, value: 0 }} className="flex-1 text-xs" />;
}

/** The one line that says what happens next. A person being needed beats everything else. */
function StatusLine({ lead, visitAt }: { lead: Lead; visitAt: number | null }) {
  if (lead.needsHuman) {
    return <NeedsPerson reason={lead.needsHuman} isShort className="text-xs" />;
  }
  if (lead.stage === "lost") {
    return lead.lostReason && lead.value > 0 ? (
      <span className="text-xs text-ink-3">{lead.lostReason}</span>
    ) : null;
  }
  return visitAt === null ? null : <VisitLine at={visitAt} />;
}

/** What a card says. Memoised so dragging one card does not redraw the other sixty. */
export const LeadCardContent = memo(function LeadCardContent({
  lead,
  visitAt,
  isFresh,
  nameClassName,
}: {
  lead: Lead;
  visitAt: number | null;
  isFresh: boolean;
  /** Makes room where a menu button always sits in the top corner. */
  nameClassName?: string;
}) {
  return (
    <>
      {isFresh && (
        <span className="mb-0.5 self-start rounded-sm bg-ink px-1.5 text-xs leading-4.5 font-medium text-canvas">
          {lead.stage === "booked" ? "Just booked" : "Just in"}
        </span>
      )}
      <span className={cn("flex items-start gap-2", nameClassName)}>
        <span className="line-clamp-2 min-w-0 flex-1 font-medium break-words">{lead.name}</span>
        <UrgencyMark urgency={lead.urgency} className="h-5" />
      </span>
      {lead.company && <span className="line-clamp-2 text-xs text-ink-2">{lead.company}</span>}
      <span className="line-clamp-2 text-xs text-ink-2">{lead.need}</span>
      <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
        <Worth lead={lead} />
        <ResponseTime lead={lead} className="ml-auto text-xs" />
      </span>
      <StatusLine lead={lead} visitAt={visitAt} />
    </>
  );
});

export const cardFrame = (isFresh: boolean) =>
  cn(
    "flex w-full flex-col gap-1 rounded-lg border bg-card p-2.5 text-left select-none",
    isFresh ? "border-ink" : "hover:border-line-strong",
  );
