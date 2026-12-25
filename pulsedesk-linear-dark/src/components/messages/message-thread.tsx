"use client";

import { clock } from "@/lib/format";
import { useFill } from "@/lib/store";
import type { Lead, TimelineEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

/** STUB: agent 3 builds the real thread. The props are the contract. */
export function MessageThread({
  lead,
  events,
  className,
}: {
  lead: Lead;
  /** Oldest first. Anything that is not a message or a call is skipped or shown as a divider. */
  events: TimelineEvent[];
  className?: string;
}) {
  const fill = useFill();
  return (
    <ol className={cn("flex flex-col gap-2", className)}>
      {events.map((event) =>
        event.kind === "message" ? (
          <li
            key={event.id}
            className={cn(
              "max-w-[80%] rounded-lg border px-3 py-2",
              event.direction === "out" ? "self-end bg-raised" : "self-start",
            )}
          >
            <p>{fill(event.body, lead)}</p>
            <p className="num mt-1 text-2xs text-ink-3">{clock(event.at)}</p>
          </li>
        ) : null,
      )}
    </ol>
  );
}
