"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { takeSnapshot } from "@/components/roi/roi-state";
import { isTrack, NOT_STARTED, type Clock, type OwnGapId, type TrackId } from "@/lib/pitch";
import type { NotesAt } from "@/lib/pitch-board";
import type { Before } from "@/lib/pitch-stage";
import { smallStorage } from "@/lib/saved";
import { backToOwn } from "@/lib/store";

/**
 * The show as it stands. Every screen loads this small part; the script, the
 * notes and everything that moves the app load when a show is opened.
 */

type Numbers = ReturnType<typeof takeSnapshot>;

interface Show {
  /** prep is the card before the first step. */
  phase: "off" | "prep" | "on";
  track: TrackId;
  /** The step on show, or the one an earlier show was left at. */
  stepId: string | null;
  notes: NotesAt;
  clock: Clock;
  /** The calculator before the card was opened, and path and query of the page that was open. */
  numbers: Numbers | null;
  home: string;
  /** The desk before the first step. null until there was one. */
  before: Before | null;
  /** The prospect's numbers from an earlier show in this tab, for going on with it. */
  theirs: Numbers | null;
  /** The company whose numbers were in when the card was opened, empty when it had no name. null: none were in. */
  leftover: string | null;
  who: string;
  when: string;
  /** Names the line to the second window, so shows in two tabs stay apart. */
  showId: string;
}

const NEW: Show = {
  phase: "off",
  track: "cold",
  stepId: null,
  notes: "open",
  clock: NOT_STARTED,
  numbers: null,
  home: "/",
  before: null,
  theirs: null,
  leftover: null,
  who: "",
  when: "",
  showId: "",
};

/** A show that cannot be gone on with is no show. */
function usable(value: unknown): Partial<Show> {
  const show = (value ?? {}) as Partial<Show>;
  const known = typeof show.track === "string" && isTrack(show.track) && (show.stepId === null || typeof show.stepId === "string");
  return known ? show : {};
}

/** Kept for this tab, so a reload in front of an audience carries on where it was. */
export const usePitch = create<Show>()(
  persist(() => NEW, {
    name: "orderdesk-pro-pitch",
    version: 1,
    storage: createJSONStorage(() => smallStorage("sessionStorage")),
    merge: (stored, fresh) => ({ ...fresh, ...usable(stored) }),
  }),
);

// The show plays on a copy of the desk. Without the show there is no use for one.
if (usePitch.getState().phase === "off") backToOwn();

/** What the presenter says about their own business. The same in every show, so it is kept for good. */
export const useOwn = create<Record<Exclude<OwnGapId, "who" | "when">, string>>()(
  persist(() => ({ heard: "", now: "", customers: "", raising: "", use: "", until: "" }), {
    name: "orderdesk-pro-presenter",
    version: 1,
    storage: createJSONStorage(() => smallStorage("localStorage")),
    merge: (stored, fresh) => ({
      ...fresh,
      ...Object.fromEntries(Object.entries(stored ?? {}).filter(([gap, words]) => gap in fresh && typeof words === "string")),
    }),
  }),
);

/** Opens the card before the first step. A show that is on goes on, unless a link asks for the other track. */
export function openPitch(track = usePitch.getState().track) {
  const { phase, track: last, stepId, showId } = usePitch.getState();
  if (phase === "on" && track === last) return;
  usePitch.setState({
    phase: "prep",
    track,
    stepId: track === last ? stepId : null,
    notes: "open",
    showId: showId || Math.random().toString(36).slice(2),
  });
}
