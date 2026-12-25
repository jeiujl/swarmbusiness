"use client";

/**
 * Plays a run on a real clock. Everything in it is decided when it starts, so the
 * clock only reveals what is already there, and a timer that fires late (a browser
 * slows down tabs nobody looks at) catches up by itself. The lead goes on the board
 * once, whole, at the end.
 */

import { create } from "zustand";
import { usePulse } from "@/lib/store/pulse";
import { useUi } from "@/lib/store/ui";
import type { VerticalId } from "@/lib/types";
import { uid } from "@/lib/utils";
import { leadBundle } from "./run/lead";
import { momentAt, nextChange } from "./run/moment";
import { type RunPlan, planRun } from "./run/plan";
import { scenarioFor } from "./scenarios";
import type { SimInput, SimKind, SimState } from "./types";

/** Longer than anybody types into a text. */
export const LONGEST_MESSAGE = 600;

export interface Run extends RunPlan {
  /** One of ours. False when somebody typed the message. */
  isSample: boolean;
}

export interface SimStore extends SimState {
  /** The run being played, or the last one: what the screen needs beyond the contract. */
  run: Run | null;
}

const IDLE = {
  status: "idle",
  startedAt: null,
  totalMs: 0,
  steps: [],
  transcript: [],
  outcome: null,
  leadId: null,
  slotAt: null,
  run: null,
} satisfies Partial<SimStore>;

/* ------------------------------------------------------------------ */
/* Which one comes next                                                */
/* ------------------------------------------------------------------ */

/** How many sample runs of each kind have finished since the screen was fresh. */
const turns = new Map<`${VerticalId} ${SimKind}`, number>();

/** Whoever is on a call shows the strongest one, however often it has run before. */
const turnOf = (id: VerticalId, kind: SimKind) =>
  useUi.getState().presenting ? 0 : (turns.get(`${id} ${kind}`) ?? 0);

/** The run that starts when somebody presses the button now. */
export function planNext({ kind, text, name }: SimInput): Run {
  const { verticalId, workspaces, prospect } = usePulse.getState();
  const now = Date.now();
  const typed = text?.trim().slice(0, LONGEST_MESSAGE);
  const workspace = workspaces[verticalId];
  const plan = planRun({
    verticalId,
    kind,
    text: typed || scenarioFor(verticalId, kind, turnOf(verticalId, kind), now).text,
    name,
    workspace,
    prospect,
    now,
    seed: Object.keys(workspace.leads).length,
  });
  return { ...plan, isSample: !typed };
}

/* ------------------------------------------------------------------ */
/* Playing it                                                          */
/* ------------------------------------------------------------------ */

let timer: ReturnType<typeof setTimeout> | undefined;

function stopClock() {
  clearTimeout(timer);
  if (typeof document !== "undefined") document.removeEventListener("visibilitychange", advance);
}

function advance() {
  clearTimeout(timer);
  const { run, startedAt } = useSim.getState();
  if (!run || startedAt === null) return;
  const elapsed = performance.now() - startedAt;
  if (elapsed >= run.totalMs) {
    finish(run);
    return;
  }
  useSim.setState(momentAt(run, elapsed));
  timer = setTimeout(advance, Math.ceil(nextChange(run, elapsed) - elapsed));
}

function finish(run: Run) {
  stopClock();
  const { scene, kind, totalMs, isSample } = run;
  const { verticalId, topic, booking } = scene;
  const leadId = usePulse.getState().ingestLead(leadBundle(run, `${verticalId}_${uid("sim")}`));
  if (isSample) {
    const key = `${verticalId} ${kind}` as const;
    turns.set(key, (turns.get(key) ?? 0) + 1);
  }
  useSim.setState({
    ...momentAt(run, totalMs),
    status: "done",
    outcome: topic.outcome,
    leadId,
    slotAt: booking?.startAt ?? null,
  });
}

export const useSim = create<SimStore>()((set, get) => ({
  ...IDLE,
  runId: 0,
  kind: "missed_call",

  start: (input) => {
    const { status, run, runId } = get();
    stopClock();
    /* Somebody who went on to another industry still finds this lead in the first one. */
    if (status === "running" && run?.scene.verticalId !== usePulse.getState().verticalId) {
      if (run) finish(run);
    }
    const next = planNext(input);
    set({
      ...IDLE,
      ...momentAt(next, 0),
      status: "running",
      runId: runId + 1,
      kind: next.kind,
      startedAt: performance.now(),
      totalMs: next.totalMs,
      run: next,
    });
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", advance);
    advance();
  },

  reset: () => {
    stopClock();
    turns.clear();
    set(IDLE);
  },
}));

usePulse.subscribe(({ verticalId }, before) => {
  if (verticalId === before.verticalId) return;
  turns.clear();
  if (useSim.getState().status === "done") useSim.setState(IDLE);
});
