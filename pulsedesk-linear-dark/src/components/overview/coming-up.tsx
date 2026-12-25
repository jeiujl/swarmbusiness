"use client";

import { ContactLink } from "@/components/lead";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { clock, dayLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useBusiness, useVertical, useWorkspace } from "@/lib/store";
import { upcoming } from "./upcoming";

const SHOWN = 5;

export function ComingUp() {
  const { lexicon, team } = useVertical();
  const { agentName } = useBusiness();
  const { appointments } = useWorkspace();
  const now = useNow();
  const visits = upcoming(appointments, now).slice(0, SHOWN);
  return (
    <Card asChild>
      <section aria-labelledby="coming-up" className="flex flex-col" data-testid="coming-up">
        <CardHeader
          title={<span id="coming-up">Coming up</span>}
          description={
            visits.length > 0 ? `The next ${lexicon.bookingPlural} on the calendar.` : undefined
          }
          className="items-start pt-3"
        />
        {visits.length === 0 ? (
          <EmptyState
            title={`No ${lexicon.bookingPlural} booked`}
            body={`As soon as ${agentName}, the AI, books one, it is listed here with the time and who is going.`}
            className="flex-1 justify-center border-t py-10"
          />
        ) : (
          <ol className="flex-1 divide-y border-t">
            {visits.map((visit) => {
              const goer = team.find(({ id }) => id === visit.assigneeId);
              return (
                <li
                  key={visit.id}
                  className="relative flex gap-3 px-4 py-2.5 has-[a]:hover:bg-hover"
                >
                  <p className="w-20 shrink-0">
                    <span className="num block text-sm">{clock(visit.startAt)}</span>
                    <span className="block text-xs text-ink-3">{dayLabel(visit.startAt, now)}</span>
                  </p>
                  <div className="min-w-0 flex-1 sm:flex sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {visit.leadId ? (
                          <ContactLink
                            leadId={visit.leadId}
                            className="rounded-xs after:absolute after:inset-0"
                          >
                            {visit.title}
                          </ContactLink>
                        ) : (
                          visit.title
                        )}
                      </p>
                      <p className="truncate text-xs text-ink-2">{visit.customer}</p>
                    </div>
                    <div className="min-w-0 text-xs text-ink-3 sm:max-w-32 sm:shrink-0 sm:text-right">
                      {goer && <p className="truncate text-ink-2 max-sm:hidden">{goer.name}</p>}
                      <p className="truncate">
                        {visit.status === "held"
                          ? "Held, not confirmed"
                          : visit.bookedBy === "ai"
                            ? `Booked by ${agentName}`
                            : "Booked by the office"}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </Card>
  );
}
