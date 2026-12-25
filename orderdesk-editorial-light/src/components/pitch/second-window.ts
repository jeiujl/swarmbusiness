"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "@/components/ui";
import type { Act, Board } from "@/lib/pitch-board";
import { showNotes } from "./director";
import { usePitch } from "./pitch-state";

/**
 * The notes in a window of their own, for whoever shares the first one. That
 * window keeps nothing: it draws the board it is sent and sends back what was
 * pressed. A show has its own line, so shows in two tabs do not mix.
 */

/** From the notes to the show. */
type FromNotes = { say: "hello" } | { say: "act"; act: Act } | { say: "bye" };
/** From the show to the notes. who: is anybody there? leaving: this page is being reloaded or closed. */
type FromShow = { say: "board"; board: Board } | { say: "who" } | { say: "leaving" } | { say: "gone" };

const WINDOW = "orderdesk-presenter-";
const channelOf = (showId: string) => new BroadcastChannel(`orderdesk-pitch-${showId}`);

export const canOpenSecond = (): boolean => typeof BroadcastChannel !== "undefined";

/** Browsers only let this happen in answer to a click. */
export function openSecond() {
  const second = window.open("/presenter", WINDOW + usePitch.getState().showId, "popup,width=480,height=860");
  if (second) return second.focus();
  toast({
    tone: "check",
    title: "The second window was blocked",
    body: "Allow pop-ups for this page in the address bar, then try again.",
  });
}

/** How long a window that is still there takes to answer. */
const ANSWER_MS = 1500;

/** Closing the notes must not put a script in front of the audience. The card before it holds none. */
function lost() {
  const { notes, phase } = usePitch.getState();
  if (notes === "window") showNotes(phase === "prep" ? "open" : "hidden");
}

/** The show's end of the line. */
export function useSecondWindow(board: Board | null, onAct: (act: Act) => void) {
  const showId = usePitch((s) => s.showId);
  const line = useRef<BroadcastChannel | null>(null);
  const send = useEffectEvent((message: FromShow) => line.current?.postMessage(message));
  const sendBoard = useEffectEvent(() => {
    if (board) send({ say: "board", board });
  });
  const hear = useEffectEvent((message: FromNotes) => {
    if (message.say === "act") return onAct(message.act);
    if (message.say === "bye") return lost();
    if (usePitch.getState().notes !== "window") showNotes("window");
    sendBoard();
  });

  useEffect(() => {
    if (!showId || !canOpenSecond()) return;
    let answered = false;
    const channel = channelOf(showId);
    line.current = channel;
    channel.onmessage = ({ data }: MessageEvent<FromNotes>) => {
      answered = true;
      hear(data);
    };
    const leaving = () => send({ say: "leaving" });
    window.addEventListener("pagehide", leaving);
    // After a reload the notes may still be open next door, or not.
    send({ say: "who" });
    const timer = window.setTimeout(() => {
      if (!answered) lost();
    }, ANSWER_MS);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", leaving);
      // Not for a show that goes on: the notes would close.
      if (usePitch.getState().phase === "off") send({ say: "gone" });
      line.current = null;
      channel.close();
    };
  }, [showId]);

  useEffect(() => sendBoard(), [board]);
}

const never = () => () => {};
/** The show this window was opened for. Empty when somebody opened the page by itself. */
const showOf = () => (window.name.startsWith(WINDOW) ? window.name.slice(WINDOW.length) : "");

export type Reception =
  /** Opened by itself, without a show. */
  | "alone"
  | "waiting"
  | "on"
  | "over";

/** The notes' end of the line. */
export function useShow(): { reception: Reception; board: Board | null; send: (act: Act) => void } {
  const showId = useSyncExternalStore(never, showOf, () => null);
  const [board, setBoard] = useState<Board | null>(null);
  const [reception, setReception] = useState<Reception>("waiting");
  const line = useRef<BroadcastChannel | null>(null);
  const send = (message: FromNotes) => line.current?.postMessage(message);

  useEffect(() => {
    if (!showId) return;
    const channel = channelOf(showId);
    line.current = channel;
    channel.onmessage = ({ data }: MessageEvent<FromShow>) => {
      if (data.say === "who") return send({ say: "hello" });
      if (data.say === "leaving") return setReception("waiting");
      if (data.say === "gone") {
        setReception("over");
        // Works for a window that a script opened, which this one is.
        return window.close();
      }
      setBoard(data.board);
      setReception("on");
    };
    const bye = () => send({ say: "bye" });
    window.addEventListener("pagehide", bye);
    send({ say: "hello" });
    return () => {
      window.removeEventListener("pagehide", bye);
      line.current = null;
      channel.close();
    };
  }, [showId]);

  return {
    reception: showId === "" ? "alone" : reception,
    board,
    send: (act) => send({ say: "act", act }),
  };
}
