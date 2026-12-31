import { count, moneyWhole } from "@/lib/format";
import {
  GAPS,
  indexOf,
  type Clock,
  type Filled,
  type GapId,
  type Live,
  type Source,
  type Step,
  type TrackId,
  type Words,
} from "@/lib/pitch";
import type { AppLink } from "@/lib/app-link";
import type { Cast } from "@/lib/pitch-cast";
import { objectionsFor, type Objection } from "@/lib/pitch-objections";
import { leftOut, propsOf } from "@/lib/pitch-tracks";

/**
 * Everything the presenter's notes show, as plain data. The same notes stand
 * beside the app or in a second window, which gets this over a channel and sends
 * an Act back.
 */

/** Where the app is, compared with what the step needs. */
export type Status =
  /** The page is opening, or the thing to point at is not drawn yet. */
  | "moving"
  | "there"
  /** The page is right and the thing to point at is not on it. */
  | "missing"
  /** Somebody went to another page by hand. */
  | "away";

/** Where the notes are. hidden: the audience sees a caption instead. */
export type NotesAt = "open" | "hidden" | "window";

/** What has been typed into the presenter's fields. */
export type Values = Record<Exclude<GapId, "requests" | "price">, string> & {
  requests: number | null;
  price: number | null;
};

export interface Answer {
  id: string;
  /** What they said. */
  they: string;
  say: Words[];
  sources: Source[];
}

/** The card before the first step. */
export interface Prep {
  /** Requests the show works on. worked: something had been done with it already. */
  props: { title: string; worked: boolean }[];
  /** Steps this desk has nothing to show for, and why. */
  leftOut: string[];
  /** Where an earlier show was left. */
  goOn: { id: string; title: string; clock: Clock } | null;
  /** Whose numbers were in the calculator already, empty when they had no name. null: nobody's. */
  leftover: string | null;
}

export interface Board {
  phase: "prep" | "on";
  track: TrackId;
  steps: { id: string; title: string; seconds: number }[];
  /** Place in steps of the one on show. */
  at: number;
  say: Words[];
  notice: string;
  cue: string | null;
  sources: Source[];
  handOver: boolean;
  status: Status;
  /** What to do when the thing to point at is missing. */
  help: string;
  /** This step starts over a request that had been worked on. */
  restarted: boolean;
  /** Fields worth filling in now. On the card, all of them. */
  asks: GapId[];
  values: Values;
  filled: Filled;
  /** Our number for a field that is still empty. */
  requestsGuess: number;
  expected: Answer[];
  others: Answer[];
  clock: Clock;
  notes: NotesAt;
  /** The calculator with these numbers in it. */
  link: AppLink;
  prep: Prep;
}

/** What the notes can ask for. */
export type Act =
  | { do: "next" | "back" | "again" | "go-on" | "pause" | "resume" | "clear" | "save" | "window" | "end" }
  | { do: "go"; id: string }
  | { do: "track"; track: TrackId }
  | { do: "fill"; id: GapId; value: string | number | null }
  | { do: "notes"; at: NotesAt };

/** What was typed, the way it reads inside a sentence. */
export function filledFrom({ requests, price, ...words }: Values): Filled {
  const said = Object.entries(words)
    .map(([id, text]) => [id, text.trim().replace(/[.\s]+$/, "")])
    .filter(([, text]) => text !== "");
  return {
    ...Object.fromEntries(said),
    ...(requests === null ? {} : { requests: count(requests) }),
    ...(price === null ? {} : { price: moneyWhole(price) }),
  };
}

const CAREFUL = "It is not on this page. Say your piece and go on, or open it by hand.";

export interface Stand {
  phase: Board["phase"];
  track: TrackId;
  stepId: string | null;
  cast: Cast;
  steps: Step[];
  live: Live;
  status: Status;
  values: Values;
  requestsGuess: number;
  clock: Clock;
  notes: NotesAt;
  link: AppLink;
  /** Requests something had been done with before the show. */
  worked: (docId: string) => boolean;
  /** Where an earlier show was left, with its clock. */
  left: { stepId: string; clock: Clock } | null;
  leftover: string | null;
}

export function boardOf(stand: Stand): Board {
  const { phase, track, stepId, cast, steps, live, clock, worked, left } = stand;
  const at = indexOf(steps, stepId ?? "");
  const step = steps[at];
  const docId = step.scene?.order?.docId;
  const answer = ({ id, they, answer: say, sources = [] }: Objection): Answer => ({
    id,
    they,
    say: say(live, cast),
    sources,
  });
  const objections = objectionsFor(track, phase === "on" ? step.expect : []);
  const all = [...objections.now, ...objections.rest];
  const wanted = new Set([...steps, ...all].flatMap(({ asks = [] }) => asks));
  const leftAt = left ? steps.find(({ id }) => id === left.stepId) : undefined;

  return {
    phase,
    track,
    steps: steps.map(({ id, title, seconds }) => ({ id, title, seconds })),
    at,
    say: step.say(live),
    notice: step.notice,
    cue: step.cue ?? null,
    sources: step.sources ?? [],
    handOver: step.handOver ?? false,
    status: stand.status,
    help: step.missing ?? CAREFUL,
    restarted:
      docId !== undefined && worked(docId) && steps.findIndex(({ scene }) => scene?.order?.docId === docId) === at,
    asks: phase === "on" ? (step.asks ?? []) : (Object.keys(GAPS) as GapId[]).filter((id) => wanted.has(id)),
    values: stand.values,
    filled: live.filled,
    requestsGuess: stand.requestsGuess,
    expected: objections.now.map(answer),
    others: objections.rest.map(answer),
    clock,
    notes: stand.notes,
    link: stand.link,
    prep: {
      props: propsOf(steps).map(({ docId: id, title }) => ({ title, worked: worked(id) })),
      leftOut: leftOut(track, cast, live.todo),
      // Stopping at the first step leaves nothing to go on with.
      goOn: left && leftAt && leftAt !== steps[0] ? { id: leftAt.id, title: leftAt.title, clock: left.clock } : null,
      leftover: stand.leftover,
    },
  };
}
