import type { EventInput, MemoryInput, NudgeInput, SimTime, TaskInput } from "@/lib/sim/types";

/*
 * What the page and POST /api/agent say to each other when a text is beyond the
 * built-in rules and a model is connected.
 */

/**
 * The only things a model can do in the thread. Nothing here reaches another
 * person or spends money: those always go through a draft and a yes.
 */
export type AgentStep =
  | { do: "say"; text: string }
  | { do: "remember"; memory: MemoryInput }
  | { do: "nudge"; nudge: NudgeInput }
  | { do: "event"; event: EventInput }
  | { do: "task"; task: TaskInput }
  | { do: "offer"; options: string[] };

export type AgentRequest = {
  text: string;
  /** Wall-clock time in the thread, stored as if it were UTC. */
  now: SimTime;
  /** The last few messages before this one, oldest first, in plain words. */
  thread: { from: "me" | "pilot"; text: string }[];
  memories: { key: string; text: string }[];
  events: { title: string; start: SimTime; end: SimTime; place?: string }[];
  tasks: { title: string; due?: SimTime }[];
  nudges: { title: string; at?: SimTime }[];
};

/** `steps` is null when no model is connected, so the page knows not to ask again. */
export type AgentResponse = { ok: true; steps: AgentStep[] | null } | { ok: false; error: string };
