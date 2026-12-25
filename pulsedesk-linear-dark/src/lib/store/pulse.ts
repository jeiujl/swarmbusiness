"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { VERTICALS, buildWorkspace } from "@/lib/data";
import {
  STAGE_KEYS,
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
import { clamp, uid } from "@/lib/utils";

export const STORAGE_KEY = "pulsedesk";
export const STORAGE_VERSION = 1;

const EMPTY_PROSPECT: Prospect = {
  business: "",
  contact: "",
  city: "",
  callerName: "",
  callerCompany: "",
};

/** Everything the simulator hands over when a run finishes. */
export interface LeadBundle {
  lead: Lead;
  events: NewTimelineEvent[];
  appointment?: Omit<Appointment, "id" | "leadId">;
}

export interface BoardPosition {
  stage: StageKey;
  index: number;
}

export interface PulseState {
  verticalId: VerticalId;
  workspaces: Record<VerticalId, Workspace>;
  prospect: Prospect;
  /** When the browser last wrote state, used to keep relative times fresh. */
  savedAt: number;

  setVertical: (id: VerticalId) => void;

  /** Returns where the card was, so a toast can offer Undo. */
  moveLead: (leadId: string, to: StageKey, index?: number) => BoardPosition | null;
  updateLead: (leadId: string, patch: Partial<Lead>) => void;
  /** "Not a lead", or back again. Only leads stay on the board. */
  setKind: (leadId: string, kind: ContactKind) => void;
  /** Adds a lead with its history and booking in one update. Returns the lead id. */
  ingestLead: (bundle: LeadBundle) => string;
  appendEvent: (leadId: string, event: NewTimelineEvent) => void;
  /** A person replies: the AI steps back and any sequence stops. */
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

  exportJson: () => string;
  importJson: (json: string) => { ok: true } | { ok: false; error: string };
}

export function verticalOfLead(leadId: string): VerticalId | null {
  const prefix = leadId.slice(0, leadId.indexOf("_"));
  return VERTICAL_IDS.find((id) => id === prefix) ?? null;
}

export function buildAllWorkspaces(now: number): Record<VerticalId, Workspace> {
  return Object.fromEntries(
    VERTICAL_IDS.map((id) => [id, buildWorkspace(id, now)]),
  ) as Record<VerticalId, Workspace>;
}

function withEvent(
  workspace: Workspace,
  leadId: string,
  event: NewTimelineEvent,
): Workspace["events"] {
  const created = { ...event, id: uid("evt") } as TimelineEvent;
  return { ...workspace.events, [leadId]: [...(workspace.events[leadId] ?? []), created] };
}

function positionOf(workspace: Workspace, leadId: string): BoardPosition | null {
  for (const stage of STAGE_KEYS) {
    const index = workspace.board[stage].indexOf(leadId);
    if (index !== -1) return { stage, index };
  }
  return null;
}

function without(board: Workspace["board"], leadId: string): Workspace["board"] {
  return Object.fromEntries(
    STAGE_KEYS.map((stage) => [stage, board[stage].filter((id) => id !== leadId)]),
  ) as Workspace["board"];
}

function place(
  workspace: Workspace,
  leadId: string,
  to: StageKey,
  index: number,
): Workspace["board"] {
  const board = without(workspace.board, leadId);
  board[to].splice(clamp(index, 0, board[to].length), 0, leadId);
  return board;
}

export const usePulse = create<PulseState>()(
  persist(
    (set, get) => {
      /** Applies `change` to whichever industry owns the lead. */
      const changeLead = (
        leadId: string,
        change: (workspace: Workspace, lead: Lead) => Partial<Workspace>,
      ) => {
        const verticalId = verticalOfLead(leadId);
        if (!verticalId) return;
        set((state) => {
          const workspace = state.workspaces[verticalId];
          const lead = workspace.leads[leadId];
          if (!lead) return state;
          return {
            workspaces: {
              ...state.workspaces,
              [verticalId]: { ...workspace, ...change(workspace, lead) },
            },
          };
        });
      };

      const changeWorkspace = (change: (workspace: Workspace) => Partial<Workspace>) =>
        set((state) => {
          const workspace = state.workspaces[state.verticalId];
          return {
            workspaces: {
              ...state.workspaces,
              [state.verticalId]: { ...workspace, ...change(workspace) },
            },
          };
        });

      const patchLead = (leadId: string, patch: Partial<Lead>) =>
        changeLead(leadId, (workspace, lead) => ({
          leads: { ...workspace.leads, [leadId]: { ...lead, ...patch } },
        }));

      return {
        verticalId: "roofing",
        workspaces: buildAllWorkspaces(Date.now()),
        prospect: EMPTY_PROSPECT,
        savedAt: Date.now(),

        setVertical: (verticalId) => set({ verticalId }),

        moveLead: (leadId, to, index = 0) => {
          const verticalId = verticalOfLead(leadId);
          const before = verticalId && positionOf(get().workspaces[verticalId], leadId);
          if (!before) return null;
          changeLead(leadId, (workspace, lead) => {
            const board = place(workspace, leadId, to, index);
            if (before.stage === to) return { board };
            const at = Date.now();
            return {
              board,
              leads: { ...workspace.leads, [leadId]: { ...lead, stage: to, lastActivityAt: at } },
              events: withEvent(workspace, leadId, {
                kind: "stage",
                at,
                from: before.stage,
                to,
                by: "human",
              }),
            };
          });
          return before;
        },

        updateLead: patchLead,

        setKind: (leadId, kind) =>
          changeLead(leadId, (workspace, lead) => ({
            leads: { ...workspace.leads, [leadId]: { ...lead, kind } },
            board:
              kind === "lead"
                ? place(workspace, leadId, lead.stage, 0)
                : without(workspace.board, leadId),
          })),

        ingestLead: ({ lead, events, appointment }) => {
          set((state) => {
            const workspace = state.workspaces[lead.verticalId];
            const created = events.map(
              (event) => ({ ...event, id: uid("evt") }) as TimelineEvent,
            );
            return {
              workspaces: {
                ...state.workspaces,
                [lead.verticalId]: {
                  ...workspace,
                  leads: { ...workspace.leads, [lead.id]: lead },
                  board:
                    lead.kind === "lead"
                      ? place(workspace, lead.id, lead.stage, 0)
                      : workspace.board,
                  events: { ...workspace.events, [lead.id]: created },
                  appointments: appointment
                    ? [
                        ...workspace.appointments,
                        { ...appointment, id: uid("apt"), leadId: lead.id },
                      ]
                    : workspace.appointments,
                },
              },
            };
          });
          return lead.id;
        },

        appendEvent: (leadId, event) =>
          changeLead(leadId, (workspace, lead) => ({
            events: withEvent(workspace, leadId, event),
            leads: {
              ...workspace.leads,
              [leadId]: {
                ...lead,
                lastActivityAt: event.at,
                unread:
                  event.kind === "message" && event.direction === "in"
                    ? lead.unread + 1
                    : lead.unread,
              },
            },
          })),

        sendMessage: (leadId, body, channel = "sms") =>
          changeLead(leadId, (workspace, lead) => {
            const at = Date.now();
            return {
              events: withEvent(workspace, leadId, {
                kind: "message",
                at,
                channel,
                direction: "out",
                author: "human",
                body,
              }),
              leads: {
                ...workspace.leads,
                [leadId]: {
                  ...lead,
                  lastActivityAt: at,
                  unread: 0,
                  aiPaused: true,
                  needsHuman: undefined,
                  firstResponseMs: lead.firstResponseMs ?? at - lead.createdAt,
                  answeredBy: lead.answeredBy ?? "human",
                  sequence: lead.sequence && { ...lead.sequence, status: "paused" },
                },
              },
            };
          }),

        setAiPaused: (leadId, aiPaused) => patchLead(leadId, { aiPaused }),

        addNote: (leadId, body) =>
          changeLead(leadId, (workspace, lead) => {
            const at = Date.now();
            return {
              events: withEvent(workspace, leadId, { kind: "note", at, author: "You", body }),
              leads: { ...workspace.leads, [leadId]: { ...lead, lastActivityAt: at } },
            };
          }),

        markRead: (leadId) => {
          const verticalId = verticalOfLead(leadId);
          if (verticalId && get().workspaces[verticalId].leads[leadId]?.unread) {
            patchLead(leadId, { unread: 0 });
          }
        },

        bookAppointment: (leadId, appointment) => {
          const id = uid("apt");
          changeLead(leadId, (workspace, lead) => {
            const at = Date.now();
            const advances = lead.stage === "new" || lead.stage === "qualified";
            return {
              appointments: [...workspace.appointments, { ...appointment, id, leadId }],
              board: advances ? place(workspace, leadId, "booked", 0) : workspace.board,
              events: withEvent(workspace, leadId, {
                kind: "booking",
                at,
                appointmentId: id,
                label: appointment.title,
              }),
              leads: {
                ...workspace.leads,
                [leadId]: {
                  ...lead,
                  stage: advances ? "booked" : lead.stage,
                  lastActivityAt: at,
                },
              },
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
          changeWorkspace((workspace) => ({
            sequences: workspace.sequences.map((sequence) =>
              sequence.id === sequenceId ? { ...sequence, active } : sequence,
            ),
          })),

        updateSequenceStep: (sequenceId, stepId, patch) =>
          changeWorkspace((workspace) => ({
            sequences: workspace.sequences.map((sequence) =>
              sequence.id !== sequenceId
                ? sequence
                : {
                    ...sequence,
                    steps: sequence.steps.map((step) =>
                      step.id === stepId ? { ...step, ...patch } : step,
                    ),
                  },
            ),
          })),

        setRoi: (patch) =>
          changeWorkspace((workspace) => ({ roi: { ...workspace.roi, ...patch } })),

        resetRoi: () =>
          changeWorkspace(() => ({ roi: { ...VERTICALS[get().verticalId].roiDefaults } })),

        setProspect: (patch) => set((state) => ({ prospect: { ...state.prospect, ...patch } })),
        clearProspect: () => set({ prospect: EMPTY_PROSPECT }),

        resetVertical: (id = get().verticalId) =>
          set((state) => ({
            workspaces: { ...state.workspaces, [id]: buildWorkspace(id, Date.now()) },
          })),

        resetAll: () =>
          set({ workspaces: buildAllWorkspaces(Date.now()), prospect: EMPTY_PROSPECT }),

        exportJson: () => {
          const { verticalId, workspaces, prospect } = get();
          return JSON.stringify(
            { app: "pulsedesk", version: STORAGE_VERSION, verticalId, prospect, workspaces },
            null,
            2,
          );
        },

        importJson: (json) => {
          try {
            const data = JSON.parse(json) as Partial<PulseState> & { app?: string };
            if (data.app !== "pulsedesk" || !data.workspaces) {
              return { ok: false, error: "That file is not a PulseDesk export." };
            }
            set({
              workspaces: { ...get().workspaces, ...data.workspaces },
              prospect: { ...EMPTY_PROSPECT, ...data.prospect },
              verticalId: data.verticalId ?? get().verticalId,
            });
            return { ok: true };
          } catch {
            return { ok: false, error: "That file is not valid JSON." };
          }
        },
      };
    },
    {
      name: STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ verticalId, workspaces, prospect }) => ({
        verticalId,
        workspaces,
        prospect,
        savedAt: Date.now(),
      }),
    },
  ),
);
