import type { PersistStorage } from "zustand/middleware";
import { INCOMING, INCOMING_BY_KEY } from "@/lib/data/incoming";
import { getSeed } from "@/lib/data/seed";
import type { WorkspaceData } from "@/lib/types";
import { applyCommands, type Command } from "@/lib/workspace/commands";
import type { Arrival, FeedState } from "./types";

export const STORAGE_KEY = "spendguard.console.v1";
const STORAGE_VERSION = 1;

/** All that is stored: what happened since the seed, never the resulting data. */
export interface StoredSession {
  /** Which seed the commands apply to. A new release may ship different demo data. */
  seed: string;
  commands: readonly Command[];
  arrived: readonly Arrival[];
  reviewerId: string;
}

export interface RestoredSession {
  data: WorkspaceData;
  commands: readonly Command[];
  reviewerId: string;
  feed: FeedState;
  notice: string | null;
}

const UNREADABLE = "The saved session could not be read, so the demo started over.";
const OUTDATED = "The demo data has changed since your last visit, so the demo started over.";

/** The demo as it opens. */
export function openingSession(notice: string | null = null): RestoredSession {
  const { data } = getSeed();
  return { data, commands: [], reviewerId: data.reviewers[0].id, feed: feedState([]), notice };
}

export function feedState(arrived: readonly Arrival[], latestId: string | null = null, playing = false): FeedState {
  return { playing, arrived, remaining: INCOMING.length - arrived.length, latestId };
}

/**
 * Rebuilds a session by replaying its commands on the seed. `undefined` means nothing was stored and `null` means
 * something was, but it could not be read. Anything that does not replay cleanly starts the demo over and says so.
 */
export function restoreSession(stored: unknown): RestoredSession {
  if (stored === undefined) return openingSession();
  if (!isStoredSession(stored)) return openingSession(UNREADABLE);
  const seed = getSeed();
  const { commands, arrived, reviewerId } = stored;
  const isCurrent = stored.seed === seed.fingerprint && arrived.every(({ key }) => Object.hasOwn(INCOMING_BY_KEY, key));
  if (!isCurrent) return openingSession(OUTDATED);
  try {
    // With nothing to replay the seed itself is kept, so a screen that already shows it does not have to change.
    const data = commands.length > 0 ? applyCommands(seed.data, commands) : seed.data;
    const submitted = new Set(commands.flatMap((command) => (command.type === "submit" ? [command.request.id] : [])));
    const isSound =
      arrived.every(({ requestId }) => submitted.has(requestId)) && data.reviewers.some(({ id }) => id === reviewerId);
    if (!isSound) return openingSession(UNREADABLE);
    return { data, commands, reviewerId, feed: feedState(arrived), notice: null };
  } catch {
    return openingSession(UNREADABLE);
  }
}

export function toStoredSession(state: Pick<RestoredSession, "commands" | "feed" | "reviewerId">): StoredSession {
  const { commands, feed, reviewerId } = state;
  return { seed: getSeed().fingerprint, commands, arrived: feed.arrived, reviewerId };
}

/** `null` stands for "not restored yet": it is never written, so a stored session survives until it has been read. */
export const sessionStorage: PersistStorage<StoredSession | null> = {
  getItem(name) {
    const text = browserStorage()?.getItem(name) ?? null;
    return text === null ? null : { state: parseState(text), version: STORAGE_VERSION };
  },
  setItem(name, value) {
    if (value.state === null) return;
    try {
      browserStorage()?.setItem(name, JSON.stringify(value));
    } catch {
      // Storage can be full or blocked. The demo still works; it just will not be remembered.
    }
  },
  removeItem(name) {
    browserStorage()?.removeItem(name);
  },
};

export const persistVersion = STORAGE_VERSION;

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function parseState(text: string): StoredSession | null {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) && isStoredSession(value.state) ? value.state : null;
  } catch {
    return null;
  }
}

function isStoredSession(value: unknown): value is StoredSession {
  return (
    isRecord(value) &&
    typeof value.seed === "string" &&
    typeof value.reviewerId === "string" &&
    Array.isArray(value.commands) &&
    value.commands.every((command) => isRecord(command) && typeof command.type === "string") &&
    Array.isArray(value.arrived) &&
    value.arrived.every((item) => isRecord(item) && typeof item.key === "string" && typeof item.requestId === "string")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
