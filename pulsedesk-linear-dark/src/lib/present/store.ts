"use client";

import { create } from "zustand";
import { VERTICALS } from "@/lib/data";
import { useSim } from "@/lib/sim";
import { usePulse } from "@/lib/store/pulse";
import { useUi } from "@/lib/store/ui";
import {
  AT_THE_TOP,
  type PitchClock,
  finish,
  moveTo,
  pause,
  play,
  positionAt,
  restart,
  settle,
  step,
  untilNextChange,
} from "./clock";
import { type SavedPitch, forgetPitch, savePitch } from "./saved-pitch";
import { type Track, type TrackId, isTrackId, trackFor } from "./track";
import { beatStart, trackLength } from "./track-time";

/**
 * Why the pitch stopped by itself. A page must never change under somebody who
 * is typing in it, or while they are looking at something else.
 */
export type HoldReason = "using-page" | "left-pitch" | "dialog";

export interface PresentationState extends PitchClock {
  trackId: TrackId;
  /** Goes up whenever the pitch wants its page on screen, even if the beat stays the same. */
  visit: number;
  /** Where on the track this pitch's call was simulated; null until it has been. */
  ranAtMs: number | null;
  hold: HoldReason | null;
  /** The caller knows the words, or has them somewhere the owner cannot see. */
  wordsHidden: boolean;

  /** Into presentation mode, at the top of the track with the clock stopped. */
  start: (trackId?: TrackId) => void;
  /** Out of presentation mode. */
  stop: () => void;
  /** Into presentation mode, or out of it. */
  toggle: () => void;
  /** Back into a pitch that the page was reloaded out of. The clock waits for the caller. */
  resume: (saved: SavedPitch) => void;

  playPause: () => void;
  next: () => void;
  previous: () => void;
  goTo: (index: number) => void;
  restart: () => void;
  /** Simulates the missed call now, on the beat that shows one. */
  run: () => void;
  setWordsHidden: (hidden: boolean) => void;

  /** Stops the clock for a reason other than the caller pressing pause. */
  interrupt: (reason: HoldReason) => void;
  /** The caller opened a page themselves: follow them if it is in the pitch, wait if not. */
  follow: (route: string) => void;
  /** Catches up with the real clock. Timers call it, and so does a tab coming back into view. */
  tick: () => void;
}

/** A run started later than this in its beat would be cut off, so the tape goes back for it. */
const RUN_SLACK_MS = 1000;

export function currentTrack(): Track {
  const { trackId } = usePresentation.getState();
  return trackFor(trackId, VERTICALS[usePulse.getState().verticalId]);
}

export const usePresentation = create<PresentationState>()((set, get) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopListening: (() => void) | undefined;

  const beats = () => currentTrack().beats;

  /** The beat with the simulated call, and where on the track the call belongs. */
  const findRun = () => {
    const index = beats().findIndex((beat) => beat.runAtMs !== undefined);
    if (index === -1) return null;
    return { index, atMs: beatStart(beats(), index) + (beats()[index].runAtMs ?? 0) };
  };

  /** Takes a new clock reading, opens the page of a new beat and sets the next alarm. */
  const apply = (
    { phase, beatIndex, positionMs, runningSince }: PitchClock,
    { open = false, ...change }: Partial<PresentationState> & { open?: boolean } = {},
  ) => {
    set((state) => ({
      phase,
      beatIndex,
      positionMs,
      runningSince,
      ...change,
      visit: open || beatIndex !== state.beatIndex ? state.visit + 1 : state.visit,
    }));
    setAlarm();
  };

  const setAlarm = () => {
    clearTimeout(timer);
    const now = performance.now();
    const untilChange = untilNextChange(get(), beats(), now);
    if (untilChange === null) return;
    const run = get().ranAtMs === null ? findRun() : null;
    const untilRun = run ? run.atMs - positionAt(get(), now) : 0;
    const wait = untilRun > 0 ? Math.min(untilRun, untilChange) : untilChange;
    timer = setTimeout(get().tick, Math.ceil(wait));
  };

  /** However a run was started, the words and the clock belong to the beat that shows it. */
  const onRunStarted = () => {
    const run = findRun();
    if (!run) return;
    const now = performance.now();
    const clock = settle(get(), beats(), now);
    const position = positionAt(clock, now);
    const inTime = clock.beatIndex === run.index && position < run.atMs + RUN_SLACK_MS;
    apply(inTime ? clock : moveTo(clock, beats(), run.atMs, now), {
      ranAtMs: inTime ? position : run.atMs,
      hold: null,
    });
  };

  const save = () => {
    const { trackId, phase, wordsHidden } = get();
    const positionMs = positionAt(get(), performance.now());
    savePitch({ trackId, phase, positionMs, wordsHidden });
  };

  /** Everything outside the pitch that can move it. Only while presenting. */
  const listen = () => {
    stopListening?.();
    const onVisibilityChange = () => {
      get().tick();
      save();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    const stops = [
      usePresentation.subscribe(save),
      useSim.subscribe((sim, before) => {
        const isNew = before.status !== "running" || sim.runId !== before.runId;
        if (sim.status === "running" && isNew) onRunStarted();
      }),
      usePulse.subscribe((pulse, before) => {
        if (pulse.verticalId === before.verticalId) return;
        // Another industry has not shown its missed call yet.
        set({ ranAtMs: null });
        get().tick();
      }),
      useUi.subscribe(({ paletteOpen, shortcutsOpen, personalizeOpen }) => {
        if (paletteOpen || shortcutsOpen || personalizeOpen) get().interrupt("dialog");
      }),
    ];
    stopListening = () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stops.forEach((stop) => stop());
      stopListening = undefined;
    };
  };

  /** The last pitch's call on the simulator would spoil this one's, finished or not. */
  const clearLastRun = () => {
    if (useSim.getState().status !== "idle") useSim.getState().reset();
  };

  return {
    ...AT_THE_TOP,
    trackId: "cold-call",
    visit: 0,
    ranAtMs: null,
    hold: null,
    wordsHidden: false,

    start: (trackId) => {
      clearLastRun();
      if (isTrackId(trackId)) set({ trackId });
      listen();
      apply(AT_THE_TOP, { ranAtMs: null, hold: null, open: true });
      useUi.getState().setPresenting(true);
    },

    stop: () => {
      clearTimeout(timer);
      stopListening?.();
      forgetPitch();
      useUi.getState().setPresenting(false);
      set({ ...AT_THE_TOP, ranAtMs: null, hold: null });
    },

    toggle: () => (useUi.getState().presenting ? get().stop() : get().start()),

    resume: ({ trackId, phase, positionMs, wordsHidden }) => {
      set({ trackId, wordsHidden });
      const over = phase === "finished" || positionMs >= trackLength(beats());
      const from = phase === "ready" ? AT_THE_TOP : { ...AT_THE_TOP, phase: "paused" as const };
      listen();
      apply(over ? finish(beats()) : moveTo(from, beats(), positionMs, performance.now()), {
        ranAtMs: null,
        hold: null,
        open: true,
      });
      useUi.getState().setPresenting(true);
    },

    playPause: () => {
      get().tick();
      const { phase, runningSince, hold } = get();
      const now = performance.now();
      if (phase === "finished") return;
      if (runningSince !== null) {
        apply(pause(get(), beats(), now), { hold: null });
      } else {
        apply(play(get(), beats(), now), { hold: null, open: hold === "left-pitch" });
        get().tick();
      }
    },

    next: () => apply(step(get(), beats(), 1, performance.now()), { hold: null }),

    previous: () =>
      apply(step(get(), beats(), -1, performance.now()), { hold: null, open: true }),

    goTo: (index) => {
      if (!beats()[index]) return;
      apply(moveTo(get(), beats(), beatStart(beats(), index), performance.now()), {
        hold: null,
        open: true,
      });
    },

    restart: () => {
      clearLastRun();
      apply(restart(get(), beats(), performance.now()), { ranAtMs: null, hold: null, open: true });
    },

    run: () => {
      // Pressed twice, it would start over in front of the owner.
      if (get().ranAtMs !== null && useSim.getState().status === "running") return;
      useSim.getState().start({ kind: "missed_call" });
    },

    setWordsHidden: (wordsHidden) => set({ wordsHidden }),

    interrupt: (hold) => {
      if (get().runningSince === null) return;
      apply(pause(get(), beats(), performance.now()), { hold });
    },

    follow: (route) => {
      const now = performance.now();
      const index = beats().findIndex((beat) => beat.route === route);
      if (index === -1) {
        apply(pause(get(), beats(), now), { hold: "left-pitch" });
      } else if (index !== get().beatIndex) {
        apply(moveTo(get(), beats(), beatStart(beats(), index), now), { hold: null });
      } else if (get().hold === "left-pitch") {
        set({ hold: null });
      }
    },

    tick: () => {
      const now = performance.now();
      const clock = settle(get(), beats(), now);
      apply(clock);
      const run = findRun();
      const due =
        run !== null &&
        clock.phase === "running" &&
        clock.beatIndex === run.index &&
        get().ranAtMs === null &&
        positionAt(clock, now) >= run.atMs;
      if (due) get().run();
    },
  };
});
