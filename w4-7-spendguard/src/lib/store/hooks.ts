"use client";

import { useEffect } from "react";
import type { Person } from "@/lib/types";
import { useConsole } from "./console";
import { STORAGE_KEY } from "./session";

/** How long the feed waits between scripted requests while it plays. */
export const ARRIVAL_INTERVAL_MS = 4_000;

/**
 * Restores the stored demo, follows changes made in other tabs, and brings in scripted requests while the feed
 * plays. Mount it once, in the shell.
 */
export function useConsoleSession(): void {
  const playing = useConsole((state) => state.feed.playing);

  useEffect(() => {
    void useConsole.persist.rehydrate();
    const onStorage = (event: StorageEvent) => {
      // A null key means the whole storage was cleared.
      if (event.key === STORAGE_KEY || event.key === null) void useConsole.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) useConsole.getState().arriveNext();
    }, ARRIVAL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [playing]);
}

/** The signed-in reviewer. */
export function useReviewer(): Person {
  return useConsole((state) => state.data.reviewers.find(({ id }) => id === state.reviewerId) ?? state.data.reviewers[0]);
}
