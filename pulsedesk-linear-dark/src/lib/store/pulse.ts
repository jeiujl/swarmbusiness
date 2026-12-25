"use client";

import { create } from "zustand";
import { INDUSTRIES, VERTICALS } from "@/lib/data";
import { saySlotInFull } from "@/lib/data/calendar";
import { type BoardPosition, place, positionOf, without } from "@/lib/store/board";
import { EMPTY_PROSPECT, readExport, writeExport } from "@/lib/store/formats";
import { afterEvent, inStage, stopSequence } from "@/lib/store/lead-rules";
import { openStorage, plantAll } from "@/lib/store/persistence";
import { plant } from "@/lib/store/sample";
import {
  VERTICAL_IDS,
  type Appointment,
  type ContactKind,
  type Lead,
  type NewTimelineEvent,
  type Prospect,
  type RoiInputs,
  type SequenceStep,
  type StageKey,
  type TimelineEvent,
  type VerticalId,
  type Workspace,
} from "@/lib/types";
import { uid } from "@/lib/utils";

/** Everything the simulator hands over when a run finishes. */
export interface LeadBundle {
  lead: Lead;
  events: NewTimelineEvent[];
  appointment?: Omit<Appointment, "id" | "leadId">;
}

export interface PulseState {
  verticalId: VerticalId;
  workspaces: Record<VerticalId, Workspace>;
  prospect: Prospect;

  setVertical: (id: VerticalId) => void;

  /** Returns where the card was, so a toast can offer Undo. */
  moveLead: (leadId: string, to: StageKey, index?: number) => BoardPosition | null;
  updateLead: (leadId: string, patch: Partial<Lead>) => void;
  /** "Not a lead", or back again. Only leads stay on the board. */
  setKind: (leadId: string, kind: ContactKind) => void;
  /** Adds a lead with its history and booking in one update. Returns the lead id. */
  ingestLead: (bundle: LeadBundle) => string;
  /** Adds to the history, with what follows from it: an answer, a stopped sequence, an opt-out. */
  appendEvent: (leadId: string, event: NewTimelineEvent) => void;
  /** A person replies: the AI steps back and any sequence stops. Never texts an opted-out number. */
  sendMessage: (leadId: string, body: string, channel?: "sms" | "email") => void;
  setAiPaused: (leadId: string, paused: boolean) => void;
  addNote: (leadId: string, body: string) => void;
  markRead: (leadId: string) => void;
  bookAppointment: (leadId: string, appointment: Omit<Appointment, "id" | "leadId">) => string;

  enrollInSequence: (leadId: string, sequenceId: string) => void;
  leaveSequence: (leadId: string) => void;
  setSequenceActive: (sequenceId: string, active: boolean) => void;
  updateSequenceStep: (
    sequenceId: string,
    stepId: string,
    patch: Partial<Omit<SequenceStep, "id">>,
  ) => void;

  setRoi: (patch: Partial<RoiInputs>) => void;
  resetRoi: () => void;

  setProspect: (patch: Partial<Prospect>) => void;
  clearProspect: () => void;

  /** Puts one industry (default: the current one) back to its sample data. */
  resetVertical: (id?: VerticalId) => void;
  resetAll: () => void;

  /** Every industry in full, for a file. */
  exportJson: () => string;
  /** Changes nothing unless the whole file is sound. */
  importJson: (json: string) => { ok: true } | { ok: false; error: string };
}

export function verticalOfLead(leadId: string): VerticalId | null {
  const prefix = leadId.slice(0, leadId.indexOf("_"));
  return VERTICAL_IDS.find((id) => id === prefix) ?? null;
}

interface Change {
  lead: Lead;
  events?: NewTimelineEvent[];
  board?: Workspace["board"];
  appointments?: Appointment[];
}

/** Writes one contact back, with the new lines in its history and what follows from them. */
function apply(workspace: Workspace, { lead, events = [], ...lists }: Change): Workspace {
  const added = events.map((event) => ({ ...event, id: uid("evt") }) as TimelineEvent);
  return {
    ...workspace,
    ...lists,
    leads: { ...workspace.leads, [lead.id]: events.reduce(afterEvent, lead) },
    events: {
      ...workspace.events,
      [lead.id]: [...(workspace.events[lead.id] ?? []), ...added],
    },
  };
}

/* ------------------------------------------------------------------ */

const storage = openStorage(Date.now());

export const usePulse = create<PulseState>()((set, get) => {
  const changeWorkspace = (id: VerticalId, change: (workspace: Workspace) => Workspace) =>
    set(({ workspaces }) => ({ workspaces: { ...workspaces, [id]: change(workspaces[id]) } }));

  const changeCurrent = (change: (workspace: Workspace) => Partial<Workspace>) =>
    changeWorkspace(get().verticalId, (workspace) => ({ ...workspace, ...change(workspace) }));

  const find = (leadId: string) => {
    const id = verticalOfLead(leadId);
    const workspace = id && get().workspaces[id];
    const lead = workspace?.leads[leadId];
    return lead && { workspace, lead };
  };

  /** Does nothing when nobody has that id. */
  const changeLead = (
    leadId: string,
    change: (lead: Lead, workspace: Workspace, now: number) => Change,
  ) => {
    const found = find(leadId);
    if (!found) return;
    const { lead, workspace } = found;
    changeWorkspace(lead.verticalId, () => apply(workspace, change(lead, workspace, Date.now())));
  };

  const patchLead = (leadId: string, patch: Partial<Lead>) =>
    changeLead(leadId, (lead) => ({ lead: { ...lead, ...patch } }));

  return {
    ...storage.state,

    setVertical: (verticalId) => set({ verticalId }),

    moveLead: (leadId, to, index = 0) => {
      const found = find(leadId);
      const before = found ? positionOf(found.workspace.board, leadId) : null;
      if (!before) return null;
      changeLead(leadId, (lead, workspace, at) => {
        const board = place(workspace.board, leadId, { stage: to, index });
        if (before.stage === to) return { lead, board };
        const event = { kind: "stage", at, from: before.stage, to, by: "human" } as const;
        return { lead: inStage(lead, to), board, events: [event] };
      });
      return before;
    },

    updateLead: patchLead,

    setKind: (leadId, kind) =>
      changeLead(leadId, (lead, { board }) => ({
        lead: { ...lead, kind },
        board:
          kind === "lead"
            ? place(board, leadId, { stage: lead.stage, index: 0 })
            : without(board, leadId),
      })),

    ingestLead: ({ lead, events, appointment }) => {
      const visit = appointment && { ...appointment, id: uid("apt"), leadId: lead.id };
      const history = events.map(
        (event): TimelineEvent => ({
          ...event,
          ...(event.kind === "booking" && visit && { appointmentId: visit.id }),
          id: uid("evt"),
        }),
      );
      changeWorkspace(lead.verticalId, (workspace) => ({
        ...workspace,
        leads: { ...workspace.leads, [lead.id]: lead },
        board:
          lead.kind === "lead"
            ? place(workspace.board, lead.id, { stage: lead.stage, index: 0 })
            : workspace.board,
        events: { ...workspace.events, [lead.id]: history },
        appointments: visit ? [...workspace.appointments, visit] : workspace.appointments,
      }));
      return lead.id;
    },

    appendEvent: (leadId, event) => changeLead(leadId, (lead) => ({ lead, events: [event] })),

    sendMessage: (leadId, body, channel = "sms") => {
      if (channel === "sms" && find(leadId)?.lead.textConsent === "opted_out") return;
      changeLead(leadId, (lead, _, at) => ({
        lead: {
          ...lead,
          unread: 0,
          aiPaused: true,
          needsHuman: undefined,
          sequence: stopSequence(lead, "paused"),
        },
        events: [{ kind: "message", at, channel, direction: "out", author: "human", body }],
      }));
    },

    setAiPaused: (leadId, aiPaused) => patchLead(leadId, { aiPaused }),

    addNote: (leadId, body) =>
      changeLead(leadId, (lead, _, at) => ({
        lead,
        events: [{ kind: "note", at, author: "You", body }],
      })),

    markRead: (leadId) => {
      if (find(leadId)?.lead.unread) patchLead(leadId, { unread: 0 });
    },

    bookAppointment: (leadId, appointment) => {
      const id = uid("apt");
      changeLead(leadId, (lead, { appointments, board }, at) => {
        const { title, startAt, durationMin } = appointment;
        const { schedule } = INDUSTRIES[lead.verticalId];
        const when = saySlotInFull(startAt, durationMin, schedule);
        const isNext = lead.kind === "lead" && (lead.stage === "new" || lead.stage === "qualified");
        const events: NewTimelineEvent[] = [
          { kind: "booking", at, appointmentId: id, label: `${title}, ${when}` },
        ];
        if (isNext) {
          events.push({ kind: "stage", at, from: lead.stage, to: "booked", by: appointment.bookedBy });
        }
        return {
          lead: isNext ? inStage(lead, "booked") : lead,
          board: isNext ? place(board, leadId, { stage: "booked", index: 0 }) : board,
          appointments: [...appointments, { ...appointment, id, leadId }],
          events,
        };
      });
      return id;
    },

    enrollInSequence: (leadId, sequenceId) =>
      patchLead(leadId, {
        sequence: { sequenceId, stepIndex: 0, status: "active", enrolledAt: Date.now() },
      }),

    leaveSequence: (leadId) => patchLead(leadId, { sequence: undefined }),

    setSequenceActive: (sequenceId, active) =>
      changeCurrent(({ sequences }) => ({
        sequences: sequences.map((sequence) =>
          sequence.id === sequenceId ? { ...sequence, active } : sequence,
        ),
      })),

    updateSequenceStep: (sequenceId, stepId, patch) =>
      changeCurrent(({ sequences }) => ({
        sequences: sequences.map((sequence) => {
          if (sequence.id !== sequenceId) return sequence;
          const steps = sequence.steps.map((step) =>
            step.id === stepId ? { ...step, ...patch } : step,
          );
          return { ...sequence, steps };
        }),
      })),

    setRoi: (patch) => changeCurrent(({ roi }) => ({ roi: { ...roi, ...patch } })),

    resetRoi: () => changeCurrent(() => ({ roi: { ...VERTICALS[get().verticalId].roiDefaults } })),

    setProspect: (patch) => set(({ prospect }) => ({ prospect: { ...prospect, ...patch } })),
    clearProspect: () => set({ prospect: EMPTY_PROSPECT }),

    resetVertical: (id = get().verticalId) => changeWorkspace(id, () => plant(id, Date.now())),

    resetAll: () => set({ workspaces: plantAll(Date.now()), prospect: EMPTY_PROSPECT }),

    exportJson: () => writeExport(get(), Date.now()),

    importJson: (json) => {
      const file = readExport(json, Date.now());
      if (!file.ok) return file;
      const { verticalId, prospect, workspaces } = file;
      set({ verticalId, prospect, workspaces: { ...get().workspaces, ...workspaces } });
      return { ok: true };
    },
  };
});

storage.keep(usePulse);
