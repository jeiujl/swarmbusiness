/** Contract between the simulator engine and everything that shows a run. */

export const SIM_STEP_KEYS = [
  "capture",
  "identify",
  "understand",
  "qualify",
  "calendar",
  "book",
  "confirm",
] as const;
export type SimStepKey = (typeof SIM_STEP_KEYS)[number];

export type SimKind = "missed_call" | "web_lead";
export type SimStatus = "idle" | "running" | "done";
/** `handoff` = a person has to take it; `declined` = outside what this business does. */
export type SimOutcome = "booked" | "handoff" | "declined";

export interface SimStep {
  key: SimStepKey;
  /** "Read what they need" */
  label: string;
  /** What it found, in plain words: "Active leak, second floor, insurance claim open". */
  detail: string;
  /** When the step starts, counted from the moment the lead arrived. */
  atMs: number;
  /** How long it takes. */
  ms: number;
  state: "pending" | "active" | "done" | "skipped";
}

export interface SimMessage {
  id: string;
  from: "customer" | "ai";
  body: string;
  /** Offset from the moment the lead arrived. */
  atMs: number;
}

export interface SimInput {
  kind: SimKind;
  /** The customer's own words. Omitted: a realistic one for the current industry. */
  text?: string;
  name?: string;
}

export interface SimState {
  status: SimStatus;
  /** Goes up by one per run, so effects can tell two runs apart. */
  runId: number;
  kind: SimKind;
  /** performance.now() at the start of the run. */
  startedAt: number | null;
  /** Length of the whole run, known as soon as it starts. */
  totalMs: number;
  steps: SimStep[];
  transcript: SimMessage[];
  outcome: SimOutcome | null;
  /** Set once the lead is on the board. */
  leadId: string | null;
  /** Start time of the booked appointment. */
  slotAt: number | null;
  start: (input: SimInput) => void;
  reset: () => void;
}
