import { ROUTES } from "@/lib/routes";
import type { VerticalConfig } from "@/lib/types";
import { BEATS } from "./beats";

/**
 * A timed walk through the product: which screen, for how long, and what to say.
 * The clock, the overlay and the notes window work on any track, so a new kind
 * of presentation is one more entry in TRACKS.
 */
export interface Track {
  id: TrackId;
  label: string;
  beats: readonly TrackBeat[];
}

export interface TrackBeat {
  key: string;
  /** Page on show while this beat is read out. */
  route: string;
  /** That page's name in the menu. Safe for a prospect to read. */
  screen: string;
  seconds: number;
  /** tokens */
  title: string;
  /** Lines to read aloud, one breath each. tokens */
  say: readonly string[];
  /** What to point at on the screen. tokens */
  cue: string;
  /** How far into the beat a missed call is simulated. Only on the beat that shows one. */
  runAtMs?: number;
}

export const TRACK_IDS = ["cold-call"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

/** Long enough to say "watch this", short enough that nobody wonders what to look at. */
const RUN_AT_MS = 2500;

const TRACKS: Record<TrackId, (vertical: VerticalConfig) => Track> = {
  "cold-call": ({ scripts }) => ({
    id: "cold-call",
    label: "Cold call",
    beats: BEATS.map((timing) => {
      const words = scripts.pitch.find((beat) => beat.key === timing.key);
      return {
        ...timing,
        title: words?.title ?? "",
        say: words?.say ?? [],
        cue: words?.cue ?? "",
        runAtMs: timing.key === "proof" ? RUN_AT_MS : undefined,
      };
    }),
  }),
};

export function isTrackId(value: unknown): value is TrackId {
  return TRACK_IDS.some((id) => id === value);
}

export function trackFor(trackId: TrackId, vertical: VerticalConfig): Track {
  return TRACKS[trackId](vertical);
}

/** The beat that shows the calculator, for going through the owner's own numbers. */
export function numbersBeat({ beats }: Track): number {
  return beats.findIndex(({ route }) => route === ROUTES.roi);
}

/** The same track with its {tokens} replaced. */
export function withWords(track: Track, fill: (template: string) => string): Track {
  return {
    ...track,
    beats: track.beats.map((beat) => ({
      ...beat,
      title: fill(beat.title),
      say: beat.say.map((line) => fill(line)),
      cue: fill(beat.cue),
    })),
  };
}
