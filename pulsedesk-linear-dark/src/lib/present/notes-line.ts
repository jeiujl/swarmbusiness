import { VERTICALS, isVerticalId } from "@/lib/data";
import type { Prospect, VerticalId } from "@/lib/types";
import { PITCH_PHASES, type PitchPhase } from "./clock";
import type { RunWindow } from "./pacing";
import type { HoldReason } from "./store";
import { type TrackId, isTrackId, trackFor } from "./track";

/**
 * The line between the main window, which runs the pitch, and the notes window,
 * which shows the words and passes on key presses. Each main window has an id,
 * so two of them open side by side do not talk over each other.
 */

/** Everything the notes window needs to show the right words at the right moment. */
export interface PitchSnapshot {
  presenting: boolean;
  trackId: TrackId;
  verticalId: VerticalId;
  prospect: Prospect;
  phase: PitchPhase;
  beatIndex: number;
  /** Position at the moment of sending. The receiver counts on from there with its own clock. */
  positionMs: number;
  isMoving: boolean;
  hold: HoldReason | null;
  run: RunWindow | null;
}

export const PITCH_COMMANDS = [
  "start",
  "play-pause",
  "next",
  "previous",
  "restart",
  "run",
  "tick",
] as const;
export type PitchCommand = (typeof PITCH_COMMANDS)[number];

export type NotesMessage =
  /** The pitch as it stands. Sent on every change, and in answer to every hello. */
  | { kind: "pitch"; host: string; snapshot: PitchSnapshot }
  /** A notes window is open. `host` is null while it does not know whose it is. */
  | { kind: "hello"; host: string | null }
  | { kind: "command"; host: string; command: PitchCommand }
  | { kind: "go-to"; host: string; beatIndex: number }
  /** One of the two is closing or reloading. */
  | { kind: "bye"; host: string; from: "pitch" | "notes" };

const NAME = "pulsedesk-notes";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const PROSPECT_FIELDS = [
  "business",
  "contact",
  "city",
  "callerName",
  "callerCompany",
] as const satisfies (keyof Prospect)[];

function isProspect(value: unknown): value is Prospect {
  return isRecord(value) && PROSPECT_FIELDS.every((field) => typeof value[field] === "string");
}

function isRunWindow(value: unknown): value is RunWindow {
  return isRecord(value) && typeof value.running === "boolean" && Number.isFinite(value.endsAtMs);
}

function isSnapshot(value: unknown): value is PitchSnapshot {
  return (
    isRecord(value) &&
    typeof value.presenting === "boolean" &&
    isTrackId(value.trackId) &&
    isVerticalId(value.verticalId) &&
    isProspect(value.prospect) &&
    PITCH_PHASES.some((phase) => phase === value.phase) &&
    typeof value.beatIndex === "number" &&
    value.beatIndex in trackFor(value.trackId, VERTICALS[value.verticalId]).beats &&
    Number.isFinite(value.positionMs) &&
    typeof value.isMoving === "boolean" &&
    (value.run === null || isRunWindow(value.run))
  );
}

/** Another tab may still be running an older version, so nothing is taken on trust. */
export function readMessage(value: unknown): NotesMessage | null {
  if (!isRecord(value)) return null;
  const { kind, host } = value;
  if (kind === "hello" && (host === null || typeof host === "string")) {
    return { kind, host };
  }
  if (typeof host !== "string") return null;
  if (kind === "pitch" && isSnapshot(value.snapshot)) {
    return { kind, host, snapshot: value.snapshot };
  }
  if (kind === "command") {
    const command = PITCH_COMMANDS.find((known) => known === value.command);
    return command ? { kind, host, command } : null;
  }
  if (kind === "go-to" && typeof value.beatIndex === "number") {
    return { kind, host, beatIndex: value.beatIndex };
  }
  if (kind === "bye" && (value.from === "pitch" || value.from === "notes")) {
    return { kind, host, from: value.from };
  }
  return null;
}

export interface NotesLine {
  send: (message: NotesMessage) => void;
  close: () => void;
}

/** For browsers without BroadcastChannel: writing to localStorage tells every other window. */
function openStorageLine(onMessage: (message: NotesMessage) => void): NotesLine {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== NAME || !event.newValue) return;
    try {
      const message = readMessage(JSON.parse(event.newValue));
      if (message) onMessage(message);
    } catch {}
  };
  window.addEventListener("storage", onStorage);
  return {
    send: (message) => {
      try {
        // Removed again at once, so the same message can be sent twice in a row.
        localStorage.setItem(NAME, JSON.stringify(message));
        localStorage.removeItem(NAME);
      } catch {}
    },
    close: () => window.removeEventListener("storage", onStorage),
  };
}

export function openNotesLine(onMessage: (message: NotesMessage) => void): NotesLine {
  if (typeof BroadcastChannel === "undefined") return openStorageLine(onMessage);
  const channel = new BroadcastChannel(NAME);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    const message = readMessage(event.data);
    if (message) onMessage(message);
  };
  return {
    send: (message) => channel.postMessage(message),
    close: () => channel.close(),
  };
}
