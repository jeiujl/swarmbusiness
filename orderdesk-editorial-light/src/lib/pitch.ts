import type { RoiInputs } from "@/lib/roi";
import type { TourStop } from "@/lib/tour";

/**
 * Pitch mode without a screen: what a track is made of, and the rules for moving
 * through one. pitch-cast.ts reads the facts from the desk, the words are in
 * pitch-cold.ts and pitch-investor.ts, and pitch-stage.ts moves the app.
 */

export type TrackId = "cold" | "investor";

export const TRACKS: Record<TrackId, { label: string; about: string; seconds: number }> = {
  cold: {
    label: "Cold call",
    about: "For the owner or sales manager of a distributor, on a shared screen. About three minutes.",
    seconds: 180,
  },
  investor: {
    label: "Investor",
    about: "For someone who may put money in. About six minutes.",
    seconds: 360,
  },
};

export const isTrack = (value: unknown): value is TrackId => value === "cold" || value === "investor";

/* ------------------------------------------------------------------ */
/* What only the presenter knows                                       */
/* ------------------------------------------------------------------ */

interface Gap {
  /** On the field. */
  label: string;
  /** In the script, for as long as it is empty. */
  gap: string;
  hint?: string;
}

const gaps = <T extends string>(all: Record<T, Gap>) => all;

/**
 * Facts the script needs and nobody here can know. Until one is filled in, the
 * script shows the gap. company, requests and price are the calculator's own.
 */
export const GAPS = gaps({
  who: { label: "Their first name", gap: "their first name" },
  company: { label: "Their company", gap: "their company" },
  requests: { label: "Requests a day", gap: "how many" },
  price: { label: "Your price a month", gap: "your price" },
  when: { label: "When you will run their requests", gap: "a day and a time", hint: "“Thursday at two”" },
  heard: {
    label: "What distributors have told you",
    gap: "what you have heard from distributors",
    hint: "In their words. Only what you really heard.",
  },
  now: { label: "What has changed lately", gap: "what makes it possible now" },
  customers: {
    label: "Who uses it today",
    gap: "their names, or nobody yet",
    hint: "If that is nobody yet, write that.",
  },
  raising: { label: "How much you are raising", gap: "how much" },
  use: { label: "What the money is for", gap: "what the money is for" },
  until: { label: "What it gets you to", gap: "what it gets you to" },
});

export type GapId = keyof typeof GAPS;
export type Filled = Partial<Record<GapId, string>>;

/** The ones that are remembered with the presenter, not with the prospect. */
export type OwnGapId = Exclude<GapId, "company" | "requests" | "price">;

/* ------------------------------------------------------------------ */
/* Words                                                               */
/* ------------------------------------------------------------------ */

/** Speech. A fact comes from the desk or the calculator, a gap from the presenter. */
export type Words = (string | { fact: string } | { gap: GapId })[];

/** say`${"Carla"} asks for ${"$38.50"}.` Anything put in is a fact, unless it is a gap. */
export const say = (strings: TemplateStringsArray, ...values: (string | number | { gap: GapId })[]): Words =>
  strings
    .flatMap((text, i): Words => {
      const value = values[i];
      if (value === undefined) return [text];
      return [text, typeof value === "object" ? value : { fact: String(value) }];
    })
    .filter((part) => part !== "");

export const gap = (id: GapId) => ({ gap: id });

/** The words as plain text, with what has been filled in. */
export const spoken = (words: Words, filled: Filled = {}): string =>
  words
    .map((part) => {
      if (typeof part === "string") return part;
      return "fact" in part ? part.fact : (filled[part.gap] ?? `[${GAPS[part.gap].gap}]`);
    })
    .join("");

/* ------------------------------------------------------------------ */
/* Steps                                                               */
/* ------------------------------------------------------------------ */

/**
 * What is done to a request for the show, always in the same sequence, so that a
 * step can be reached from anywhere by doing what is still missing.
 */
export type Move =
  /** The price on this line goes back to what we recommend. */
  | `hold ${string}`
  /** The substitute on this line is taken. */
  | `swap ${string}`
  /** Lines only a person can settle get our best guess. */
  | "settle"
  | "approve";

/** What to light up: a place from the tour, by itself or on one line, a line, or anything else. */
export type Target = { tour: TourStop; line?: string } | { line: string } | { css: string };

/** How the app has to stand for a step. */
export interface Scene {
  /** "/roi". {quote} stands for the number of the quote filed from the order. */
  path: string;
  order?: {
    docId: string;
    moves: Move[];
    /** Read it in front of them, stage by stage. */
    live?: boolean;
  };
  /** Person id, when the step belongs to somebody other than the rep. */
  as?: string;
  at?: Target;
  /** false brings it into view without dimming the page: something is about to happen all over it. */
  dim?: false;
}

export interface Source {
  label: string;
  url: string;
}

/** What can change while the show is on. */
export interface Live {
  /** Filed from the request of the show. */
  quote: { id: string; total: number; seconds: number } | null;
  /** Requests left to do on the rep's desk, as the inbox counts them. */
  todo: number;
  /** Prices waiting for the manager. */
  waiting: number;
  inputs: RoiInputs;
  /** The reader has said how many requests they get. */
  volumeKnown: boolean;
  filled: Filled;
}

export interface Step {
  id: string;
  title: string;
  /** How long it should take. */
  seconds: number;
  /** One entry per breath. */
  say: (live: Live) => Words[];
  /** What the audience should notice. With the notes hidden they read it themselves. */
  notice: string;
  /** Something for the presenter to do, not to say. */
  cue?: string;
  /** null leaves the app where it is. */
  scene: Scene | null;
  /** What to do when the thing to point at is not on the screen. */
  missing?: string;
  /** Worth filling in here. */
  asks?: GapId[];
  /** Where a figure in the script comes from. */
  sources?: Source[];
  /** Objections likely at this point, by id. */
  expect?: string[];
  /** Offers the business case and the link to the filled-in calculator. */
  handOver?: boolean;
}

/** Where a step is now. When the script changed and it is gone, the first one. */
export const indexOf = (steps: Pick<Step, "id">[], id: string): number =>
  Math.max(0, steps.findIndex((step) => step.id === id));

/* ------------------------------------------------------------------ */
/* The clock                                                           */
/* ------------------------------------------------------------------ */

export interface Clock {
  /** Epoch ms. null until the first step. */
  startedAt: number | null;
  pausedAt: number | null;
  /** Milliseconds spent paused so far. */
  pausedFor: number;
}

export const NOT_STARTED: Clock = { startedAt: null, pausedAt: null, pausedFor: 0 };

export const started = (now: number): Clock => ({ startedAt: now, pausedAt: null, pausedFor: 0 });

export const paused = (clock: Clock, now: number): Clock =>
  clock.startedAt === null || clock.pausedAt !== null ? clock : { ...clock, pausedAt: now };

export const resumed = (clock: Clock, now: number): Clock =>
  clock.pausedAt === null
    ? clock
    : { ...clock, pausedAt: null, pausedFor: clock.pausedFor + now - clock.pausedAt };

/** Whole seconds since the start, breaks left out. */
export const elapsed = ({ startedAt, pausedAt, pausedFor }: Clock, now: number): number =>
  startedAt === null ? 0 : Math.max(0, Math.floor(((pausedAt ?? now) - startedAt - pausedFor) / 1000));

/** "1:05" */
export const clockLabel = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** Seconds into the show at which each step should be over. */
export const dueTimes = (steps: Pick<Step, "seconds">[]): number[] => {
  let total = 0;
  return steps.map(({ seconds }) => (total += seconds));
};
