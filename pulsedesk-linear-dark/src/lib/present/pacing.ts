import type { TrackBeat } from "./track";

/** A breath between two lines takes about as long as saying this many words. */
const BREATH_WORDS = 1.5;
/** An easy pace on the phone: about 160 words a minute. */
const WORD_MS = 375;

/** Where the simulated call stands, in ms from the start of its beat. */
export interface RunWindow {
  running: boolean;
  endsAtMs: number;
}

function effort(line: string): number {
  return line.trim().split(/\s+/).length + BREATH_WORDS;
}

/** The line being said after `share` (0 to 1) of the time for all of them. Longer lines get longer. */
function lineAfter(lines: readonly string[], share: number): number {
  const total = lines.reduce((sum, line) => sum + effort(line), 0);
  let spoken = 0;
  for (let index = 0; index < lines.length; index++) {
    spoken += effort(lines[index]);
    if (share * total < spoken) return index;
  }
  return Math.max(0, lines.length - 1);
}

/**
 * Which line to read out now, or null when the caller should keep quiet and let
 * the screen talk. On the beat with the simulated call, the first line sets it
 * up, nobody speaks until the call is over, and the rest follows. The call may
 * come in before the first line is finished: the caller gets to finish it.
 */
export function currentLine(
  beat: TrackBeat,
  offsetMs: number,
  run: RunWindow | null,
): number | null {
  const { say, seconds, runAtMs } = beat;
  const lengthMs = seconds * 1000;
  if (runAtMs === undefined || say.length < 2) return lineAfter(say, offsetMs / lengthMs);
  if (!run) return 0;
  if (run.running) return offsetMs < effort(say[0]) * WORD_MS ? 0 : null;
  const left = lengthMs - run.endsAtMs;
  const share = left > 0 ? Math.max(0, offsetMs - run.endsAtMs) / left : 1;
  return 1 + lineAfter(say.slice(1), share);
}
