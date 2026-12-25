import { PITCH_PHASES, type PitchPhase } from "./clock";
import { type TrackId, isTrackId } from "./track";

/** Enough to carry on after the page was reloaded in the middle of a call. */
export interface SavedPitch {
  trackId: TrackId;
  phase: PitchPhase;
  positionMs: number;
  wordsHidden: boolean;
}

const KEY = "pulsedesk.present";

function isSavedPitch(value: unknown): value is SavedPitch {
  if (typeof value !== "object" || value === null) return false;
  const { trackId, phase, positionMs, wordsHidden } = value as Partial<SavedPitch>;
  return (
    isTrackId(trackId) &&
    PITCH_PHASES.some((known) => known === phase) &&
    typeof positionMs === "number" &&
    positionMs >= 0 &&
    typeof wordsHidden === "boolean"
  );
}

/* Session storage belongs to one tab, so a second tab does not start presenting by itself.
   It can be switched off altogether. Then a reload simply starts from the top. */

export function savePitch(pitch: SavedPitch): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(pitch));
  } catch {}
}

export function readSavedPitch(): SavedPitch | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return isSavedPitch(value) ? value : null;
  } catch {
    return null;
  }
}

export function forgetPitch(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
