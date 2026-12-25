"use client";

import { useEffect, useEffectEvent } from "react";
import { create } from "zustand";
import { useSim } from "@/lib/sim";
import { usePulse } from "@/lib/store/pulse";
import { useUi } from "@/lib/store/ui";
import { uid } from "@/lib/utils";
import { positionAt } from "./clock";
import { type PitchCommand, type PitchSnapshot, openNotesLine } from "./notes-line";
import { currentRun } from "./run-window";
import { usePresentation } from "./store";

/** The notes window, as the main window sees it. */
interface NotesWindowState {
  /** It is showing the words, so the main window must not. */
  isOpen: boolean;
  /** The browser refused to open it. */
  isBlocked: boolean;
}

export const useNotesWindow = create<NotesWindowState>()(() => ({
  isOpen: false,
  isBlocked: false,
}));

const HOST_KEY = "pulsedesk.window";
const CHECK_EVERY_MS = 2000;
/** Longer than a hidden window's slowed-down timers, so a covered window is not declared closed. */
const SILENT_MS = 7000;
/** A window that reloads says goodbye too, and is back within this time. */
const RELOAD_MS = 1500;

let popup: Window | null = null;
let hostId: string | null = null;

/** Names this window, and keeps the name through a reload so the notes find it again. */
function getHostId(): string {
  if (hostId) return hostId;
  hostId = uid("win");
  try {
    hostId = sessionStorage.getItem(HOST_KEY) ?? hostId;
    sessionStorage.setItem(HOST_KEY, hostId);
  } catch {}
  return hostId;
}

export function notesUrl(): string {
  return `/present/notes?host=${getHostId()}`;
}

export function openNotesWindow(): void {
  if (popup && !popup.closed) {
    popup.focus();
    return;
  }
  popup = window.open(notesUrl(), "pulsedesk-notes", "popup,width=600,height=820");
  useNotesWindow.setState({ isBlocked: popup === null });
}

function takeSnapshot(): PitchSnapshot {
  const pitch = usePresentation.getState();
  const { verticalId, prospect } = usePulse.getState();
  return {
    presenting: useUi.getState().presenting,
    trackId: pitch.trackId,
    verticalId,
    prospect,
    phase: pitch.phase,
    beatIndex: pitch.beatIndex,
    positionMs: positionAt(pitch, performance.now()),
    isMoving: pitch.runningSince !== null,
    hold: pitch.hold,
    run: currentRun(),
  };
}

const COMMANDS: Record<PitchCommand, () => void> = {
  start: () => usePresentation.getState().start(),
  "play-pause": () => usePresentation.getState().playPause(),
  next: () => usePresentation.getState().next(),
  previous: () => usePresentation.getState().previous(),
  restart: () => usePresentation.getState().restart(),
  run: () => usePresentation.getState().run(),
  tick: () => usePresentation.getState().tick(),
};

/** Keeps the notes window in step with this one, and does what it asks. */
export function useNotesHost({ onClosed }: { onClosed: () => void }): void {
  const reportClosed = useEffectEvent(onClosed);
  useEffect(() => {
    const host = getHostId();
    let heardAt = 0;
    let goodbye: ReturnType<typeof setTimeout> | undefined;

    const sendPitch = () => line.send({ kind: "pitch", host, snapshot: takeSnapshot() });
    const sendIfOpen = () => {
      if (useNotesWindow.getState().isOpen) sendPitch();
    };
    const onHeard = () => {
      clearTimeout(goodbye);
      heardAt = performance.now();
      if (useNotesWindow.getState().isOpen) return;
      useNotesWindow.setState({ isOpen: true, isBlocked: false });
      // Still hidden if that window closes, or this one reloads, while the screen is shared.
      usePresentation.getState().setWordsHidden(true);
    };

    /** Its goodbye and the check below can both notice, and it only closed once. */
    const onGone = () => {
      clearTimeout(goodbye);
      if (!useNotesWindow.getState().isOpen) return;
      popup = null;
      useNotesWindow.setState({ isOpen: false });
      reportClosed();
    };

    const line = openNotesLine((message) => {
      if (message.kind === "hello" && message.host === null) sendPitch();
      if (message.host !== host) return;
      if (message.kind === "hello") {
        onHeard();
        sendPitch();
      } else if (message.kind === "command") {
        onHeard();
        COMMANDS[message.command]();
      } else if (message.kind === "go-to") {
        onHeard();
        usePresentation.getState().goTo(message.beatIndex);
      } else if (message.kind === "bye" && message.from === "notes") {
        clearTimeout(goodbye);
        goodbye = setTimeout(onGone, RELOAD_MS);
      }
    });

    const check = setInterval(() => {
      if (!useNotesWindow.getState().isOpen) return;
      const silentFor = performance.now() - heardAt;
      if (popup?.closed || silentFor > SILENT_MS) onGone();
      else if (silentFor > CHECK_EVERY_MS) sendPitch();
    }, CHECK_EVERY_MS);

    const stops = [
      usePresentation.subscribe(sendIfOpen),
      useUi.subscribe((ui, before) => {
        if (ui.presenting !== before.presenting) sendIfOpen();
      }),
      usePulse.subscribe((pulse, before) => {
        if (pulse.verticalId !== before.verticalId || pulse.prospect !== before.prospect) {
          sendIfOpen();
        }
      }),
      useSim.subscribe((sim, before) => {
        if (sim.status !== before.status) sendIfOpen();
      }),
    ];
    const sayBye = () => line.send({ kind: "bye", host, from: "pitch" });
    window.addEventListener("pagehide", sayBye);
    // A notes window left open by the page before a reload answers this at once.
    sendPitch();

    return () => {
      clearTimeout(goodbye);
      clearInterval(check);
      stops.forEach((stop) => stop());
      window.removeEventListener("pagehide", sayBye);
      line.close();
    };
  }, []);
}
