import type { Lead, Sequence } from "@/lib/types";
import { nextTouchAt } from "./touch-times";

export interface Rostered {
  lead: Lead;
  enrolled: NonNullable<Lead["sequence"]>;
}

export interface Roster {
  /** Still getting something, whoever is next first. On hold goes last. */
  inside: Rostered[];
  /** Replied or got to the end, latest activity first. */
  out: Rostered[];
}

/** Everyone who is or was in a sequence, as far as their record still says so. */
export function rosterOf(leads: readonly Lead[], sequence: Sequence, now: number): Roster {
  const everyone = leads.flatMap((lead): Rostered[] =>
    lead.sequence?.sequenceId === sequence.id ? [{ lead, enrolled: lead.sequence }] : [],
  );
  const due = ({ enrolled }: Rostered) =>
    enrolled.status === "active"
      ? (nextTouchAt(sequence.steps, enrolled, now) ?? Infinity)
      : Infinity;
  const isInside = ({ enrolled }: Rostered) =>
    (enrolled.status === "active" || enrolled.status === "paused") &&
    enrolled.stepIndex < sequence.steps.length;
  return {
    inside: everyone
      .filter(isInside)
      .map((person) => ({ person, at: due(person) }))
      .sort((a, b) => (a.at === b.at ? 0 : a.at - b.at))
      .map(({ person }) => person),
    out: everyone
      .filter((person) => !isInside(person))
      .sort((a, b) => b.lead.lastActivityAt - a.lead.lastActivityAt),
  };
}

/** The sequence somebody is still in, if any. */
export function runningId({ sequence }: Pick<Lead, "sequence">): string | null {
  const isRunning = sequence?.status === "active" || sequence?.status === "paused";
  return isRunning ? sequence.sequenceId : null;
}

/** Why someone cannot be added, or null when they can. */
export function whyNot(lead: Lead, sequence: Sequence): string | null {
  if (lead.textConsent === "opted_out") return "Asked for no more texts";
  return runningId(lead) === sequence.id ? "Already in it" : null;
}
