import { undoable } from "@/components/lead";
import { INDUSTRIES } from "@/lib/data";
import { saySlotInFull } from "@/lib/data/calendar";
import { usePulse, verticalOfLead } from "@/lib/store";
import type { Appointment, Lead, TimelineEvent, Workspace } from "@/lib/types";

/** "Thursday, Dec 31, 10 AM to noon", in the way this trade promises a time. */
export function whenInFull(
  { verticalId, language }: Pick<Lead, "verticalId" | "language">,
  startAt: number,
  minutes: number,
  speak: "their language" | "ours" = "ours",
): string {
  const { schedule } = INDUSTRIES[verticalId];
  return saySlotInFull(startAt, minutes, schedule, speak === "ours" ? "en" : language);
}

/** The confirmation the AI sends. Says nothing about why they are coming. */
export function confirmationText(
  lead: Pick<Lead, "verticalId" | "language">,
  startAt: number,
  minutes: number,
  isMove: boolean,
): string {
  const when = whenInFull(lead, startAt, minutes, "their language");
  if (lead.language === "es") {
    return `Su cita ${isMove ? "cambió al" : "quedó para el"} ${when}. Si algo cambia, responda por aquí.`;
  }
  return `You're ${isMove ? "now " : ""}set for ${when}. Reply here if anything changes.`;
}

/* The store can add a visit, not change one. These two belong there. */
function changeWorkspace(leadId: string, change: (workspace: Workspace) => Partial<Workspace>) {
  const verticalId = verticalOfLead(leadId);
  if (!verticalId) return;
  usePulse.setState(({ workspaces }) => ({
    workspaces: {
      ...workspaces,
      [verticalId]: { ...workspaces[verticalId], ...change(workspaces[verticalId]) },
    },
  }));
}

function changeVisit(leadId: string, visitId: string, patch: Partial<Appointment>): void {
  changeWorkspace(leadId, ({ appointments }) => ({
    appointments: appointments.map((visit) =>
      visit.id === visitId ? { ...visit, ...patch } : visit,
    ),
  }));
}

/** The store writes only the title into the history. Everyone wants to know when. */
function sayWhen(leadId: string, visitId: string, label: string): void {
  changeWorkspace(leadId, ({ events }) => ({
    events: {
      ...events,
      [leadId]: (events[leadId] ?? []).map(
        (event): TimelineEvent =>
          event.kind === "booking" && event.appointmentId === visitId ? { ...event, label } : event,
      ),
    },
  }));
}

function sendConfirmation(lead: Lead, startAt: number, minutes: number, isMove: boolean): void {
  usePulse.getState().appendEvent(lead.id, {
    kind: "message",
    at: Date.now(),
    channel: "sms",
    direction: "out",
    author: "ai",
    body: confirmationText(lead, startAt, minutes, isMove),
  });
}

export type VisitPlan = Pick<
  Appointment,
  "title" | "assigneeId" | "startAt" | "durationMin" | "location"
>;

/** Books a visit and returns the way back. An address learned on the call goes on their record. */
export function bookVisit(
  lead: Lead,
  plan: VisitPlan,
  withText: boolean,
  address?: string,
): () => void {
  return undoable(lead.id, () => {
    const { bookAppointment, updateLead } = usePulse.getState();
    const visitId = bookAppointment(lead.id, {
      ...plan,
      customer: lead.name,
      status: "confirmed",
      bookedBy: "human",
    });
    sayWhen(lead.id, visitId, `${plan.title}, ${whenInFull(lead, plan.startAt, plan.durationMin)}`);
    /* "Still need somebody?" must not go out to someone who just got a time. */
    const isChasing = lead.stage === "new" || lead.stage === "qualified";
    if (isChasing && lead.sequence?.status === "active") {
      updateLead(lead.id, { sequence: { ...lead.sequence, status: "paused" } });
    }
    if (address && address !== lead.address) updateLead(lead.id, { address });
    if (withText) sendConfirmation(lead, plan.startAt, plan.durationMin, false);
  });
}

/** Gives a visit another time or another person, and returns the way back. */
export function moveVisit(
  lead: Lead,
  visit: Appointment,
  { startAt, assigneeId }: Pick<Appointment, "startAt" | "assigneeId">,
  withText: boolean,
): () => void {
  return undoable(lead.id, () => {
    changeVisit(lead.id, visit.id, { startAt, assigneeId, status: "confirmed" });
    usePulse.getState().appendEvent(lead.id, {
      kind: "booking",
      at: Date.now(),
      appointmentId: visit.id,
      label: `${visit.title}, moved to ${whenInFull(lead, startAt, visit.durationMin)}`,
    });
    if (withText) sendConfirmation(lead, startAt, visit.durationMin, true);
  });
}

/** Takes a visit off the calendar and returns the way back. */
export function callOffVisit(lead: Lead, visit: Appointment): () => void {
  return undoable(lead.id, () => {
    changeVisit(lead.id, visit.id, { status: "cancelled" });
    const when = whenInFull(lead, visit.startAt, visit.durationMin);
    usePulse.getState().addNote(lead.id, `Called off: ${visit.title}, ${when}.`);
  });
}
