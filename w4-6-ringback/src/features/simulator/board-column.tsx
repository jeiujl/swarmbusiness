"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useRef } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { JobTicket } from "@/components/ui/job-ticket";
import { Lane } from "@/components/ui/lane";
import { Panel } from "@/components/ui/panel";
import { boardFor, worthLine } from "@/lib/board";
import { cn } from "@/lib/cn";
import { count, money } from "@/lib/format";
import { JOB_STATUS_LABEL, JOB_STATUS_LAMP } from "@/lib/labels";
import type { Metrics } from "@/lib/metrics";
import type { DayKey, LocalIso, ResolvedJob } from "@/lib/types";
import { scrollWithin } from "./scroll-within";

export interface BoardColumnProps {
  jobs: readonly ResolvedJob[];
  today: DayKey;
  now: LocalIso;
  /** The job the call on the stand has put on the board. Null until it is over, or if there is none. */
  landedJobId: string | null;
  /** It landed in front of the viewer, so the ticket drops in. */
  hit: boolean;
  /** The last 30 days, the call on the stand included. */
  month: Metrics;
  /** What that call added to them. Zero for everything but a recovered booking. */
  added: number;
  className?: string;
}

/** One lane of today's board, with the month underneath. It shows the lane the call ended up in. */
export function BoardColumn({
  jobs,
  today,
  now,
  landedJobId,
  hit,
  month,
  added,
  className,
}: BoardColumnProps) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const lanes = useMemo(() => boardFor({ jobs, day: today, today }), [jobs, today]);
  const lane =
    lanes.find((each) => each.jobs.some(({ id }) => id === landedJobId)) ??
    lanes.find(({ status }) => status === "booked");

  useLayoutEffect(() => {
    const ticket = scroller.current?.querySelector<HTMLElement>("[data-landed]");
    if (scroller.current && ticket) scrollWithin(scroller.current, ticket);
  }, [landedJobId, lane?.status]);

  if (!lane) return null;
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-col gap-3.5", className)}>
      <Lane
        title={JOB_STATUS_LABEL[lane.status]}
        lamp={JOB_STATUS_LAMP[lane.status]}
        count={lane.jobs.length}
        detail={`Today, ${worthLine(lane).replace(/^N/, "n")}`}
        className="min-h-0 lg:flex-1"
      >
        {/* Fills the tray edge to edge, so a ticket's ring is not cut off where the scrolling starts. */}
        <div
          ref={scroller}
          className="scroll-thin relative -m-2.5 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-2.5 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:content-start"
        >
          {lane.jobs.map((job) => {
            const landed = job.id === landedJobId;
            return (
              <JobTicket
                key={job.id}
                job={job}
                now={now}
                landed={landed && hit}
                selected={landed && !hit}
                onOpen={() => router.push(`/board?job=${job.id}`)}
                data-landed={landed || undefined}
                className="shrink-0"
              />
            );
          })}
          {lane.jobs.length === 0 && (
            <EmptyState title="Nothing booked for today" className="px-1.5 py-3">
              A call that books drops its ticket here.
            </EmptyState>
          )}
        </div>
      </Lane>
      <Panel aria-label="The last 30 days" className="shrink-0 px-4 py-3">
        <p className="flex items-center gap-3">
          <span className="font-display text-4xl leading-none font-bold tabular-nums">
            {count(month.booked)}
          </span>
          <span className="leading-snug">
            <span className="block font-semibold">
              recovered {month.booked === 1 ? "job" : "jobs"}, {money(month.revenue)}
            </span>
            <span className="block text-muted">in the last 30 days</span>
          </span>
        </p>
        <p className={cn("mt-2 text-sm", added > 0 ? "font-medium text-green-700" : "text-muted")}>
          {added > 0
            ? `Up ${money(added)} with this call`
            : `${money(month.afterHoursRevenue)} of it after hours`}
        </p>
      </Panel>
    </div>
  );
}
