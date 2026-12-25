import { afterEach, beforeEach } from "vitest";
import { getSeed } from "@/lib/data/seed";
import { STORAGE_KEY, useConsole } from "@/lib/store";
import { openingSession, type StoredSession } from "@/lib/store/session";

export const SEED = getSeed().data;

export const state = () => useConsole.getState();

/** What the browser has stored, or null. */
export function stored(): StoredSession | null {
  const text = localStorage.getItem(STORAGE_KEY);
  return text === null ? null : (JSON.parse(text) as { state: StoredSession }).state;
}

/** Puts text where a stored session would be, as if an earlier visit had left it there. */
export const leaveBehind = (text: string) => localStorage.setItem(STORAGE_KEY, text);
export const leaveSession = (session: unknown) => leaveBehind(JSON.stringify({ state: session, version: 1 }));

/** A tab that has just loaded: the seed is on screen, and nothing has been restored yet. */
export const freshTab = () => useConsole.setState({ ...openingSession(), ready: false });

/** Loads the page again: a fresh tab, then the stored session. */
export async function reload(): Promise<void> {
  freshTab();
  await useConsole.persist.rehydrate();
}

/** The id of a scripted request that has arrived. */
export function arrivedId(key: string): string {
  const arrival = state().feed.arrived.find((item) => item.key === key);
  if (!arrival) throw new Error(`"${key}" has not arrived`);
  return arrival.requestId;
}

/** Every test starts with empty storage and a restored, untouched demo. */
export function startEachTestFresh(): void {
  beforeEach(async () => {
    freshTab();
    localStorage.clear();
    await reload();
  });
  afterEach(() => localStorage.clear());
}
