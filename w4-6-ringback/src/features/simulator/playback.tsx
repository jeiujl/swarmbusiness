"use client";

import { useEffect, useLayoutEffect } from "react";
import { create } from "zustand";
import { shallow } from "zustand/shallow";
import { scenariosFor } from "@/data/scenarios";
import { buildRun, frameAt, nextChangeAt, TICK_MS, type PlaybackFrame } from "@/lib/engine";
import type { SimRun } from "@/lib/types";
import {
  demoDay,
  discardRun,
  getActiveShop,
  getActivity,
  getSettings,
  recordRun,
  setClock,
  useActiveShop,
  useDemoNow,
} from "@/store";

/**
 * The simulator's tape deck. It lives outside the page, so a run keeps playing while the visitor walks
 * over to the board to watch the ticket land. Nothing here is saved: a reload starts with a quiet phone.
 */

export type PlaybackStatus = "idle" | "playing" | "paused" | "done";

export const PLAYBACK_SPEEDS = [1, 2, 4] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export interface PlaybackState {
  scenarioId: string | null;
  run: SimRun | null;
  status: PlaybackStatus;
  /** Where the picture was last drawn, in milliseconds at 1x. For smooth motion use `getPlayheadMs`. */
  playheadMs: number;
  speed: PlaybackSpeed;
  /** The job this run put on the board, once it has. Null for calls that were never a job. */
  landedJobId: string | null;
  frame: PlaybackFrame | null;
}

/** Everything but the speed, which is the presenter's choice and outlives a run. */
const IDLE: Omit<PlaybackState, "speed"> = {
  scenarioId: null,
  run: null,
  status: "idle",
  playheadMs: 0,
  landedJobId: null,
  frame: null,
};

/** A longer gap means the tab was in the background. Playback waits there, it does not catch up. */
const LONGEST_GAP_MS = 250;

const usePlaybackStore = create<PlaybackState>()(() => ({ ...IDLE, speed: 1 }));

/** The exact position. The store hears about it only when the picture changes. */
let playhead = 0;
/** When the driver last ran, on the browser's clock. Null while there is nothing to measure from. */
let lastTick: number | null = null;
/** Runs already on the board. Skipping twice, or seeking back and playing on, never files one again. */
const filed = new WeakSet<SimRun>();

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

/**
 * Plays a scenario of the shop on screen against its current Settings. A run that was still going is
 * dropped. False when the shop has no such scenario.
 */
export function startRun(scenarioId: string): boolean {
  const shop = getActiveShop();
  const day = demoDay();
  const scenario = scenariosFor(shop, day).find((candidate) => candidate.id === scenarioId);
  if (!scenario) return false;

  const run = buildRun({
    scenario,
    shop,
    settings: getSettings(shop.id),
    demoDay: day,
    jobs: getActivity(shop.id).jobs,
  });
  // Only now: the run keeps the job number its earlier result had.
  discardRun(run.call.id);
  lastTick = null;
  usePlaybackStore.setState({ ...IDLE, scenarioId, run });
  show(0, "playing");
  return true;
}

export function pauseRun(): void {
  if (usePlaybackStore.getState().status === "playing") show(playhead, "paused");
}

export function resumeRun(): void {
  if (usePlaybackStore.getState().status !== "paused") return;
  lastTick = null;
  usePlaybackStore.setState({ status: "playing" });
}

/** The one big button: pause, carry on, or play it again. */
export function togglePlayback(): void {
  const { status } = usePlaybackStore.getState();
  if (status === "playing") pauseRun();
  else if (status === "paused") resumeRun();
  else if (status === "done") restartRun();
}

export function setSpeed(speed: PlaybackSpeed): void {
  usePlaybackStore.setState({ speed });
}

export function skipToEnd(): void {
  seek(Infinity);
}

/** Plays the same scenario from the top, with whatever Settings say by now. */
export function restartRun(): boolean {
  const { scenarioId } = usePlaybackStore.getState();
  return scenarioId !== null && startRun(scenarioId);
}

/** Puts the phone down. The clock on the wall goes back to resting time. */
export function clearRun(): void {
  if (usePlaybackStore.getState().status === "idle") return;
  playhead = 0;
  usePlaybackStore.setState(IDLE);
  setClock(null);
}

/** Jumps to a position. The end files the result; going back from there leaves the run paused. */
export function seek(ms: number): void {
  const { status } = usePlaybackStore.getState();
  show(ms, status === "done" ? "paused" : status);
}

/** The exact position right now, for a progress bar that moves on its own animation frame. */
export function getPlayheadMs(): number {
  return playhead;
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

/**
 * The deck: status, speed, run, landed job. Without a selector it renders again whenever the picture
 * changes, which is ten times a second while the first text is on its way and once per event after
 * that. Pass a selector to hear about one thing only. It must return a value from the state, not a
 * new object.
 */
export function usePlayback<T = PlaybackState>(
  select: (state: PlaybackState) => T = (state) => state as T,
): T {
  return usePlaybackStore(select);
}

/**
 * What the screen shows, or null when nothing is loaded. The thread, the sheet, the lamps and the
 * events keep their identity until something is added to them, so
 * `usePlaybackFrame((frame) => frame?.messages)` hears about new texts and nothing else.
 */
export function usePlaybackFrame<T = PlaybackFrame | null>(
  select: (frame: PlaybackFrame | null) => T = (frame) => frame as T,
): T {
  return usePlaybackStore((state) => select(state.frame));
}

/* ------------------------------------------------------------------ */
/* Moving                                                              */
/* ------------------------------------------------------------------ */

/** Goes to a position and publishes what the screen shows there. Reaching the end files the result. */
function show(ms: number, status: PlaybackStatus): void {
  const { run, frame: before } = usePlaybackStore.getState();
  if (!run) return;
  playhead = Math.min(run.totalMs, Math.max(0, ms || 0));
  const frame = keepUnchanged(before, frameAt(run, playhead));

  if (frame.now !== before?.now) setClock(frame.now);
  if (frame.finished && !filed.has(run)) {
    filed.add(run);
    recordRun({ call: run.call, job: run.job });
  }
  usePlaybackStore.setState({
    frame,
    playheadMs: playhead,
    status: frame.finished ? "done" : status,
    landedJobId: filed.has(run) ? (run.job?.id ?? null) : null,
  });
}

/** Hands back every list and sheet nothing was added to, so whatever draws it can sit still. */
function keepUnchanged(before: PlaybackFrame | null, after: PlaybackFrame): PlaybackFrame {
  if (!before) return after;
  const same = <T,>(was: T, is: T): T => (shallow(was, is) ? was : is);
  return {
    ...after,
    events: same(before.events, after.events),
    messages: same(before.messages, after.messages),
    workOrder: same(before.workOrder, after.workOrder),
    lamps: same(before.lamps, after.lamps),
  };
}

function tick(now: number): void {
  const elapsed = lastTick === null ? 0 : Math.min(LONGEST_GAP_MS, Math.max(0, now - lastTick));
  lastTick = now;
  const { run, status, speed } = usePlaybackStore.getState();
  if (!run || status !== "playing") return;
  const next = playhead + elapsed * speed;
  if (next < nextChangeAt(run, playhead, TICK_MS * speed)) playhead = next;
  else show(next, "playing");
}

/**
 * Turns the tape. Mount it once, in the app shell. It draws nothing, and it leaves motion to the
 * components: someone who prefers reduced motion gets the same timing without the slides and fades.
 */
export function PlaybackDriver(): null {
  const playing = usePlaybackStore((state) => state.status === "playing");
  const shop = useActiveShop();
  const wallClock = useDemoNow();

  useEffect(() => {
    if (!playing) return;
    let request = requestAnimationFrame(function next(now) {
      tick(now);
      request = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(request);
  }, [playing]);

  // The clock on the wall belongs to the run for as long as one is loaded. When something else has set
  // it, the visitor switched shops or reset the demo, and the call on screen is no longer theirs. A
  // layout effect, so the next tick cannot get in between.
  useLayoutEffect(() => {
    const { run, frame } = usePlaybackStore.getState();
    if (run && (run.shopId !== shop.id || frame?.now !== wallClock)) clearRun();
  }, [shop.id, wallClock]);

  return null;
}
