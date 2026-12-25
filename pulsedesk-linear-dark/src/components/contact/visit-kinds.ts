import type { Appointment, Lead, VerticalConfig, Workspace } from "@/lib/types";
import { groupBy } from "./group-by";

/** A kind of visit this business books: what to call it, how long, with whom and where. */
export interface VisitKind {
  title: string;
  minutes: number;
  assigneeId: string;
  /** Where all of them happen. Null when somebody drives out. */
  place: string | null;
}

const MOST_KINDS = 6;

function mostCommon<T>(values: readonly T[]): T | undefined {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Somewhere everybody comes to: the shop, the clinic, or "By phone". */
function sharedPlace(visits: readonly Appointment[]): string | null {
  const place = mostCommon(visits.map(({ location }) => location));
  const there = visits.filter(({ location }) => location === place).length;
  return place && there > visits.length / 2 && there > 1 ? place : null;
}

/**
 * What a new contact can be booked for, learned from the visits already on the
 * calendar. First what this contact had before, then what others with the same need
 * get, then whatever is most usual.
 */
export function visitKinds(
  { appointments, leads }: Pick<Workspace, "appointments" | "leads">,
  lead: Lead,
  { lexicon, services }: Pick<VerticalConfig, "lexicon" | "services">,
): VisitKind[] {
  const intake = appointments.filter(({ bookedBy, leadId }) => bookedBy === "ai" || leadId === lead.id);
  const place = sharedPlace(intake);

  const byTitle = groupBy(intake, ({ title }) => title);
  const rank = (visits: readonly Appointment[]) =>
    visits.reduce((score, { leadId }) => {
      if (leadId === lead.id) return score + 1000;
      const isSameNeed = leadId !== null && leads[leadId]?.serviceId === lead.serviceId;
      return score + (isSameNeed ? 100 : 1);
    }, 0);

  const kinds = [...byTitle]
    .sort(([, a], [, b]) => rank(b) - rank(a))
    .slice(0, MOST_KINDS)
    .map(([title, visits]) => ({
      title,
      minutes: mostCommon(visits.map(({ durationMin }) => durationMin)) ?? 60,
      assigneeId: mostCommon(visits.map(({ assigneeId }) => assigneeId)) ?? lead.assigneeId,
      place,
    }));
  if (kinds.length > 0) return kinds;

  const service = services.find(({ id }) => id === lead.serviceId);
  return [
    {
      title: lexicon.booking.charAt(0).toUpperCase() + lexicon.booking.slice(1),
      minutes: service?.durationMin ?? 60,
      assigneeId: lead.assigneeId,
      place,
    },
  ];
}
