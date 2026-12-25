import { addSeconds } from "../time";
import type { LocalIso, SimEvent, SimRun, ThreadMessage, TrackStage, WorkOrder } from "../types";
import { typingMs } from "./pacing";

export type PlaybackPhase = "ringing" | "texting" | "talking" | "done";

/** Everything the screen shows at one instant of a run. */
export interface PlaybackFrame {
  phase: PlaybackPhase;
  /** The outcome is in. */
  finished: boolean;
  /** The caller's clock. */
  now: LocalIso;
  events: SimEvent[];
  messages: ThreadMessage[];
  /** What has been written down so far. A missing key is a line that is still blank. */
  workOrder: Partial<WorkOrder>;
  /** When each lamp lit, on the caller's clock. */
  lamps: Partial<Record<TrackStage, LocalIso>>;
  /** Whose dots are showing. */
  typing: "ringback" | "caller" | null;
  /** Counts up in tenths from the missed call and stops at the first text. Null before the miss. */
  textBackSec: number | null;
}

/** The counter runs in tenths of a second. */
export const TICK_MS = 100;

/** The run as it stands `playheadMs` after pressing the button, at normal speed. */
export function frameAt(run: SimRun, playheadMs: number): PlaybackFrame {
  const ms = clampPlayhead(run, playheadMs);
  const events = run.events.filter((event) => event.playAtMs <= ms);
  const { missedMs, textedMs } = landmarks(run);
  const finished = ms >= run.totalMs;
  const phase = finished
    ? "done"
    : ms < missedMs
      ? "ringing"
      : ms < textedMs
        ? "texting"
        : "talking";

  const lamps: PlaybackFrame["lamps"] = {};
  for (const event of events) if (event.lights) lamps[event.lights] = event.at;

  // The wait plays in real time, so here the caller's clock can tick along with the counter.
  const waitedSec = Math.floor((ms - missedMs) / TICK_MS) / (1000 / TICK_MS);
  const cue = typingCue(run, ms);

  return {
    phase,
    finished,
    now:
      phase === "texting"
        ? addSeconds(run.missedAt, Math.floor(waitedSec))
        : (events.at(-1)?.at ?? run.missedAt),
    events,
    messages: events.flatMap((event) => (event.message ? [event.message] : [])),
    workOrder: Object.assign({}, ...events.map((event) => event.fills)) as Partial<WorkOrder>,
    lamps,
    typing: cue && ms >= cue.startMs ? cue.from : null,
    textBackSec: ms < missedMs ? null : ms < textedMs ? waitedSec : run.textBackSec,
  };
}

/**
 * When the picture next changes after `playheadMs`: an event, the dots, or a tick of the counter
 * while the first text is on its way. Playback sleeps until then. Infinity once nothing is left.
 * A longer `tickMs` keeps the counter at ten updates a second when a run plays at double speed.
 */
export function nextChangeAt(run: SimRun, playheadMs: number, tickMs = TICK_MS): number {
  const ms = clampPlayhead(run, playheadMs);
  const { missedMs, textedMs } = landmarks(run);
  const cue = typingCue(run, ms);
  const candidates = [
    run.events.find((event) => event.playAtMs > ms)?.playAtMs,
    cue && cue.startMs > ms ? cue.startMs : undefined,
    ms >= missedMs && ms < textedMs
      ? missedMs + (Math.floor((ms - missedMs) / tickMs) + 1) * tickMs
      : undefined,
  ];
  return Math.min(...candidates.map((candidate) => candidate ?? Infinity));
}

function clampPlayhead(run: SimRun, playheadMs: number): number {
  return Math.min(run.totalMs, Math.max(0, playheadMs || 0));
}

function landmarks(run: SimRun): { missedMs: number; textedMs: number } {
  const litAt = (stage: TrackStage) =>
    run.events.find((event) => event.lights === stage)?.playAtMs ?? 0;
  return { missedMs: litAt("missed"), textedMs: litAt("texted") };
}

/** The next text and when its dots appear. The last text always gets a moment to itself first. */
function typingCue(
  run: SimRun,
  ms: number,
): { from: "ringback" | "caller"; startMs: number } | null {
  const texts = run.events.filter((event) => event.message);
  const index = texts.findIndex((event) => event.playAtMs > ms);
  const next = texts[index];
  if (!next?.message || next.message.from === "system") return null;
  const gap = next.playAtMs - (texts[index - 1]?.playAtMs ?? 0);
  return {
    from: next.message.from,
    startMs: next.playAtMs - Math.min(typingMs(next.message.text), gap * 0.7),
  };
}
