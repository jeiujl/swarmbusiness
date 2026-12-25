import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import { dayOf, formatDay, formatSlot, formatTime } from "@/lib/time";
import type { LocalIso, ResolvedJob } from "@/lib/types";
import { Magnet } from "./magnet";
import { UrgencyFlag } from "./urgency-flag";

export interface JobTicketProps extends Omit<ComponentProps<"article">, "children" | "title"> {
  job: ResolvedJob;
  /** The demo clock. With it, anything on another day says which: "8:00 AM tomorrow". */
  now?: LocalIso;
  /** Drops the ticket in and rings it in orange. For the job that was booked a moment ago. */
  landed?: boolean;
  /** Its details are open somewhere on the screen. */
  selected?: boolean;
  /** Makes the whole ticket open the job. */
  onOpen?: () => void;
  /** Controls for the top corner, such as a Menu that moves the ticket. */
  actions?: ReactNode;
}

/** The visit if there is one, otherwise the call. Only the odd one out needs a word beside it. */
function ticketTime(job: ResolvedJob, now?: LocalIso): { time: string; note: string | null } {
  const moment = job.slot?.start ?? job.createdAt;
  const time = formatTime(moment);
  const elsewhen = now !== undefined && dayOf(moment) !== dayOf(now);
  if (!job.slot) return { time, note: elsewhen ? `called ${formatDay(moment)}` : "called in" };
  return { time, note: elsewhen ? formatSlot(job.slot, now).slice(time.length + 1) : null };
}

/** A job on the dispatch board. Goes in a Lane. */
export function JobTicket({
  job,
  now,
  landed = false,
  selected = false,
  onOpen,
  actions,
  className,
  ...rest
}: JobTicketProps) {
  const { time, note } = ticketTime(job, now);
  const lost = job.status === "lost";
  return (
    <article
      aria-label={`${job.id}, ${job.issueLabel}`}
      className={cn(
        "surface-paper relative rounded-sm border border-line px-3 pt-2.5 pb-2.5",
        landed && "animate-ticket",
        landed || selected ? "outline-3 outline-hivis" : onOpen && "hover:border-steel-400",
        className,
      )}
      {...rest}
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 truncate">
          <span
            className={cn("font-display text-2xl leading-none font-bold", lost && "text-muted")}
          >
            {time}
          </span>
          {note && <span className="ml-1.5 text-sm text-muted">{note}</span>}
        </p>
        <div className="relative z-1 flex shrink-0 items-center gap-1 self-start">
          <span className="font-mono text-xs leading-6 text-muted">{job.id}</span>
          {actions}
        </div>
      </div>

      <h3 className="mt-0.5 font-sans text-base leading-snug font-semibold">
        {onOpen ? (
          <button type="button" onClick={onOpen} className="stretch-target text-left">
            {job.issueLabel}
          </button>
        ) : (
          job.issueLabel
        )}
      </h3>
      <p className="truncate text-sm text-muted">
        {job.customer}, {job.area}
      </p>

      <div className="mt-2 flex items-center gap-2">
        {(job.techName || !lost) && <Magnet name={job.techName} />}
        {job.rescheduled ? (
          <span className="text-xs text-muted">Moved visit</span>
        ) : (
          job.urgency === "emergency" && <UrgencyFlag urgency="emergency" />
        )}
        <span
          className={cn(
            "ml-auto font-display text-lg leading-none font-bold",
            lost && "text-muted",
          )}
        >
          {money(job.value)}
        </span>
      </div>
    </article>
  );
}
