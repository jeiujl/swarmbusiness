"use client";

import { create } from "zustand";
import { usePulse } from "@/lib/store/pulse";
import { VERTICALS } from "@/lib/data";
import type { Lead } from "@/lib/types";
import { uid } from "@/lib/utils";
import { SIM_STEP_KEYS, type SimState } from "./types";

/*
 * STUB. Runs a fixed four-second schedule on a real clock and puts a booked lead
 * on the board. Agent 3 replaces the engine; the SimState shape is the contract.
 */
const STEP_MS = [180, 520, 900, 640, 560, 480, 420];
let timers: ReturnType<typeof setTimeout>[] = [];

export const useSim = create<SimState>()((set, get) => ({
  status: "idle",
  runId: 0,
  kind: "missed_call",
  startedAt: null,
  totalMs: STEP_MS.reduce((a, b) => a + b, 0),
  steps: [],
  transcript: [],
  outcome: null,
  leadId: null,
  slotAt: null,

  start: ({ kind, text, name }) => {
    timers.forEach(clearTimeout);
    timers = [];
    let at = 0;
    const steps = SIM_STEP_KEYS.map((key, i) => {
      const step = {
        key,
        label: `Stub ${key}`,
        detail: "Stub detail",
        atMs: at,
        ms: STEP_MS[i],
        state: i === 0 ? ("active" as const) : ("pending" as const),
      };
      at += STEP_MS[i];
      return step;
    });
    const verticalId = usePulse.getState().verticalId;
    set({
      status: "running",
      runId: get().runId + 1,
      kind,
      startedAt: performance.now(),
      totalMs: at,
      steps,
      transcript: [],
      outcome: null,
      leadId: null,
      slotAt: null,
    });
    steps.forEach((step, i) => {
      timers.push(
        setTimeout(() => {
          set((state) => ({
            steps: state.steps.map((s, j) => ({
              ...s,
              state: j <= i ? "done" : j === i + 1 ? "active" : s.state,
            })),
          }));
        }, step.atMs + step.ms),
      );
    });
    timers.push(
      setTimeout(() => {
        const vertical = VERTICALS[verticalId];
        const now = Date.now();
        const slot = new Date(now + 86_400_000);
        slot.setHours(9, 0, 0, 0);
        const lead: Lead = {
          id: `${verticalId}_${uid("sim")}`,
          verticalId,
          kind: "lead",
          name: name || "Stub Caller",
          phone: "(214) 555-0199",
          email: "stub•••@gmail.com",
          textConsent: kind === "missed_call" ? "called_us" : "form_checkbox",
          language: "en",
          city: vertical.business.city,
          serviceId: vertical.services[0].id,
          need: text || "Stub need",
          source: kind === "missed_call" ? "missed_call" : "web_form",
          stage: "booked",
          value: vertical.benchmarks.avgTicket,
          urgency: "now",
          createdAt: now - at,
          lastActivityAt: now,
          firstResponseMs: 1600,
          answeredBy: "ai",
          afterHours: false,
          aiPaused: false,
          score: 88,
          summary: "Stub summary.",
          qualification: [{ label: "Timeline", value: "Now", ok: true }],
          assigneeId: vertical.team[0].id,
          tags: [],
          unread: 1,
          simulated: true,
        };
        const leadId = usePulse.getState().ingestLead({
          lead,
          events: steps.map((step) => ({
            kind: "ai_step" as const,
            at: lead.createdAt + step.atMs,
            label: step.label,
            detail: step.detail,
            atMs: step.atMs + step.ms,
          })),
          appointment: {
            title: vertical.lexicon.booking,
            customer: lead.name,
            assigneeId: lead.assigneeId,
            startAt: slot.getTime(),
            durationMin: 60,
            location: lead.city,
            status: "confirmed",
            bookedBy: "ai",
          },
        });
        set({ status: "done", outcome: "booked", leadId, slotAt: slot.getTime() });
      }, at),
    );
  },

  reset: () => {
    timers.forEach(clearTimeout);
    timers = [];
    set({
      status: "idle",
      startedAt: null,
      steps: [],
      transcript: [],
      outcome: null,
      leadId: null,
      slotAt: null,
    });
  },
}));
