import { beatAt, beatStart, trackLength } from "./track-time";

/**
 * ready     nothing has been read out yet
 * running   time passes and the beats follow each other on their own
 * paused    stopped somewhere in the pitch
 * overtime  the time is used up, but the caller may be in the middle of a sentence
 * finished  over: the closing question and what to do next
 */
export const PITCH_PHASES = ["ready", "running", "paused", "overtime", "finished"] as const;
export type PitchPhase = (typeof PITCH_PHASES)[number];

/** Room to finish the last sentence before the closing screen takes over. */
export const OVERTIME_MS = 8_000;

/**
 * The pitch is a tape: one position on the track, which time moves forward and
 * the caller moves by hand. The position is always worked out from the clock
 * reading at the last press of a key, so timers that fire late cannot add up.
 */
export interface PitchClock {
  phase: PitchPhase;
  beatIndex: number;
  /** Position on the track when the tape was last started, stopped or moved. */
  positionMs: number;
  /** Clock reading at that moment while the tape runs; null while it stands still. */
  runningSince: number | null;
}

type Beats = readonly { seconds: number }[];

export const AT_THE_TOP: PitchClock = {
  phase: "ready",
  beatIndex: 0,
  positionMs: 0,
  runningSince: null,
};

export function positionAt(clock: PitchClock, now: number): number {
  const { positionMs, runningSince } = clock;
  return runningSince === null ? positionMs : positionMs + Math.max(0, now - runningSince);
}

/** The clock as it stands at `now`, however long ago anyone last looked at it. */
export function settle(clock: PitchClock, beats: Beats, now: number): PitchClock {
  if (clock.runningSince === null) return clock;
  const position = positionAt(clock, now);
  const length = trackLength(beats);
  if (position >= length + OVERTIME_MS) return finish(beats);
  const phase = position < length ? "running" : "overtime";
  const beatIndex = beatAt(beats, position);
  return phase === clock.phase && beatIndex === clock.beatIndex
    ? clock
    : { ...clock, phase, beatIndex };
}

export function play(clock: PitchClock, beats: Beats, now: number): PitchClock {
  if (clock.runningSince !== null || clock.phase === "finished") return clock;
  return settle({ ...clock, phase: "running", runningSince: now }, beats, now);
}

/** Stopping the clock once the time is up means the pitch is over, not on hold. */
export function pause(clock: PitchClock, beats: Beats, now: number): PitchClock {
  const current = settle(clock, beats, now);
  if (current.runningSince === null) return current;
  if (current.phase === "overtime") return finish(beats);
  return {
    ...current,
    phase: "paused",
    positionMs: positionAt(current, now),
    runningSince: null,
  };
}

/** Moves the tape. It keeps running if it was running, and stays put if it was not. */
export function moveTo(
  clock: PitchClock,
  beats: Beats,
  positionMs: number,
  now: number,
): PitchClock {
  const current = settle(clock, beats, now);
  const running = current.runningSince !== null;
  const phase = running ? "running" : current.phase === "ready" ? "ready" : "paused";
  return {
    phase,
    beatIndex: beatAt(beats, positionMs),
    positionMs,
    runningSince: running ? now : null,
  };
}

/** One beat on or back. Going on from the last beat ends the pitch. */
export function step(clock: PitchClock, beats: Beats, by: 1 | -1, now: number): PitchClock {
  const current = settle(clock, beats, now);
  const from = current.phase === "finished" ? beats.length : current.beatIndex;
  const target = Math.max(0, from + by);
  if (target >= beats.length) return finish(beats);
  return moveTo(current, beats, beatStart(beats, target), now);
}

/** Back to the top. Keeps running if it was running, so nobody has to press twice. */
export function restart(clock: PitchClock, beats: Beats, now: number): PitchClock {
  const running = settle(clock, beats, now).runningSince !== null;
  return running ? { ...AT_THE_TOP, phase: "running", runningSince: now } : AT_THE_TOP;
}

export function finish(beats: Beats): PitchClock {
  return {
    phase: "finished",
    beatIndex: beats.length - 1,
    positionMs: trackLength(beats),
    runningSince: null,
  };
}

/** How long until something changes on its own, or null while nothing will. */
export function untilNextChange(clock: PitchClock, beats: Beats, now: number): number | null {
  if (clock.runningSince === null) return null;
  const position = positionAt(clock, now);
  const length = trackLength(beats);
  const next =
    position < length ? beatStart(beats, beatAt(beats, position) + 1) : length + OVERTIME_MS;
  return Math.max(0, next - position);
}
