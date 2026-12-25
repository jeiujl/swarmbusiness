"use client";

import { CalendarClock, CalendarX, Ellipsis } from "lucide-react";
import {
  IconButton,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  toast,
} from "@/components/ui";
import { dayLabel, shortDate } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useBusiness, useVertical, useWorkspace } from "@/lib/store";
import type { Appointment, Lead } from "@/lib/types";
import { Section } from "./section";
import { callOffVisit, whenInFull } from "./visit-actions";

const MINUTE = 60_000;

const PAST_WORDS: Record<Appointment["status"], string> = {
  done: "Done",
  no_show: "Did not come",
  cancelled: "Called off",
  confirmed: "Was booked",
  held: "Was held",
};

function isAhead({ status, startAt, durationMin }: Appointment, now: number): boolean {
  return (status === "held" || status === "confirmed") && startAt + durationMin * MINUTE > now;
}

/** "Tomorrow, Dec 26, 10 AM to noon": the promised time, with a near day by its usual name. */
function whenFor(lead: Lead, { startAt, durationMin }: Appointment, now: number): string {
  const inFull = whenInFull(lead, startAt, durationMin);
  const day = dayLabel(startAt, now);
  return day === "Today" || day === "Tomorrow" ? inFull.replace(/^\w+/, day) : inFull;
}

function Ahead({ lead, visit }: { lead: Lead; visit: Appointment }) {
  const { team } = useVertical();
  const { agentName } = useBusiness();
  const now = useNow();
  const goer = team.find(({ id }) => id === visit.assigneeId);
  return (
    <div>
      <p className="text-base font-medium text-pretty">{whenFor(lead, visit, now)}</p>
      <p className="text-ink-2">
        {visit.title}, {visit.durationMin} minutes{goer && ` with ${goer.name}`}
      </p>
      <p className="text-ink-2">{visit.location}</p>
      <p className="mt-1 text-xs text-ink-3">
        {visit.status === "held" && "Held, not confirmed yet. "}
        {visit.bookedBy === "ai" ? `Booked by ${agentName}, AI` : "Booked by your team"}
      </p>
    </div>
  );
}

function VisitMenu({ lead, visit, onMove }: { lead: Lead; visit: Appointment; onMove: () => void }) {
  const { lexicon } = useVertical();
  const word = lexicon.booking;
  const callOff = () => {
    const undo = callOffVisit(lead, visit);
    toast({
      title: `${word.charAt(0).toUpperCase()}${word.slice(1)} called off`,
      description: `Nothing was sent to ${lead.name}. Let them know.`,
      action: { label: "Undo", onClick: undo },
    });
  };
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton icon={Ellipsis} label={`Change this ${word}`} size="sm" />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem icon={CalendarClock} onSelect={onMove}>
          Move to another time
        </MenuItem>
        <MenuItem icon={CalendarX} onSelect={callOff}>
          Call it off
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

/** Their visits, soonest first, and which of them are still to come. */
function useVisits(lead: Lead): { ahead: Appointment[]; past: Appointment[] } {
  const { appointments } = useWorkspace();
  const now = useNow();
  const visits = appointments
    .filter(({ leadId }) => leadId === lead.id)
    .sort((a, b) => a.startAt - b.startAt);
  return {
    ahead: visits.filter((visit) => isAhead(visit, now)),
    past: visits.filter((visit) => !isAhead(visit, now)),
  };
}

/** When they are next coming in, or being visited. Nothing when there is no such time. */
export function NextVisitSection({
  lead,
  onMove,
}: {
  lead: Lead;
  onMove: (visit: Appointment) => void;
}) {
  const { lexicon } = useVertical();
  const [next, ...later] = useVisits(lead).ahead;
  if (!next) return null;
  return (
    <Section
      title={`Next ${lexicon.booking}`}
      actions={<VisitMenu lead={lead} visit={next} onMove={() => onMove(next)} />}
    >
      {[next, ...later].map((visit) => (
        <Ahead key={visit.id} lead={lead} visit={visit} />
      ))}
    </Section>
  );
}

/** How earlier visits went, latest first. */
export function PastVisitsSection({ lead }: { lead: Lead }) {
  const { lexicon } = useVertical();
  const { past } = useVisits(lead);
  if (past.length === 0) return null;
  return (
    <Section title={`Earlier ${lexicon.bookingPlural}`}>
      <ul className="flex flex-col gap-1">
        {past.toReversed().map((visit) => (
          <li key={visit.id} className="flex justify-between gap-3">
            <span className="min-w-0 text-ink-2">{visit.title}</span>
            <span className="shrink-0 text-ink-3 tabular-nums">
              {PAST_WORDS[visit.status]} {shortDate(visit.startAt)}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
