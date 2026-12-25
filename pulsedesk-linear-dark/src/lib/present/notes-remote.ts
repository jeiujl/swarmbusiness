"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VERTICALS } from "@/lib/data";
import { type PitchClock, positionAt, settle, untilNextChange } from "./clock";
import {
  type NotesLine,
  type PitchCommand,
  type PitchSnapshot,
  openNotesLine,
} from "./notes-line";
import { trackFor } from "./track";

const POLL_MS = 1000;
/** Several missed answers in a row. One can go astray while the main window is busy. */
const SILENT_MS = 5000;
/** A main window that reloads says goodbye too, and is back within this time. */
const RELOAD_MS = 2000;

/** The pitch as last heard, counting on with this window's own clock. */
export type HeardPitch = Omit<PitchSnapshot, "positionMs" | "phase" | "beatIndex" | "isMoving"> &
  PitchClock;

export interface RemotePitch {
  /** `lost` means the main window was closed. The last words stay up. */
  connection: "looking" | "connected" | "lost";
  pitch: HeardPitch | null;
  send: (command: PitchCommand) => void;
  goTo: (beatIndex: number) => void;
}

function hear({ isMoving, ...snapshot }: PitchSnapshot): HeardPitch {
  return { ...snapshot, runningSince: isMoving ? performance.now() : null };
}

function freeze(pitch: HeardPitch): HeardPitch {
  if (pitch.runningSince === null) return pitch;
  return {
    ...pitch,
    phase: "paused",
    positionMs: positionAt(pitch, performance.now()),
    runningSince: null,
  };
}

/** The pitch running in the main window, followed and steered from this one. */
export function useRemotePitch(): RemotePitch {
  const [connection, setConnection] = useState<RemotePitch["connection"]>("looking");
  const [pitch, setPitch] = useState<HeardPitch | null>(null);
  const line = useRef<NotesLine | null>(null);
  const host = useRef<string | null>(null);

  useEffect(() => {
    host.current = new URLSearchParams(window.location.search).get("host");
    let silentFrom = performance.now();
    let askedAt = 0;

    const opened = openNotesLine((message) => {
      if (host.current !== null && message.host !== host.current) return;
      if (message.kind === "pitch") {
        host.current = message.host;
        silentFrom = performance.now();
        setConnection("connected");
        setPitch(hear(message.snapshot));
        // The main window also sends this to find out whether we are still here.
        if (performance.now() - askedAt > POLL_MS) ask();
      } else if (message.kind === "bye" && message.from === "pitch") {
        silentFrom = performance.now() - SILENT_MS + RELOAD_MS;
        setPitch((last) => last && freeze(last));
      }
    });
    line.current = opened;

    const ask = () => {
      askedAt = performance.now();
      opened.send({ kind: "hello", host: host.current });
    };
    const poll = setInterval(() => {
      if (performance.now() - silentFrom > SILENT_MS) {
        setConnection("lost");
        setPitch((last) => last && freeze(last));
        // From now on any main window will do, such as one opened to replace it.
        host.current = null;
      }
      ask();
    }, POLL_MS);
    const sayBye = () => {
      if (host.current) opened.send({ kind: "bye", host: host.current, from: "notes" });
    };
    window.addEventListener("pagehide", sayBye);
    ask();

    return () => {
      clearInterval(poll);
      window.removeEventListener("pagehide", sayBye);
      opened.close();
      line.current = null;
    };
  }, []);

  const send = useCallback((command: PitchCommand) => {
    if (host.current) line.current?.send({ kind: "command", host: host.current, command });
  }, []);
  const goTo = useCallback((beatIndex: number) => {
    if (host.current) line.current?.send({ kind: "go-to", host: host.current, beatIndex });
  }, []);

  /* This window is the one being looked at, so its timers are on time even when the main
     window is covered and slowed down. It turns its own page and nudges the other. */
  useEffect(() => {
    if (!pitch) return;
    const { beats } = trackFor(pitch.trackId, VERTICALS[pitch.verticalId]);
    const wait = untilNextChange(pitch, beats, performance.now());
    if (wait === null) return;
    const timer = setTimeout(() => {
      send("tick");
      setPitch((last) => last && { ...last, ...settle(last, beats, performance.now()) });
    }, Math.ceil(wait));
    return () => clearTimeout(timer);
  }, [pitch, send]);

  return { connection, pitch, send, goTo };
}
