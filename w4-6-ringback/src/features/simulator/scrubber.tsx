"use client";

import { useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import type { SimRun } from "@/lib/types";
import { getPlayheadMs, pauseRun, resumeRun, seek, usePlayback } from "./playback";

const KEY_STEPS_MS: Record<string, number> = {
  ArrowLeft: -1000,
  ArrowDown: -1000,
  ArrowRight: 1000,
  ArrowUp: 1000,
  PageDown: -5000,
  PageUp: 5000,
  Home: -Infinity,
  End: Infinity,
};

const clock = (ms: number) => {
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/**
 * Where the call has got to, and the way back to a part somebody missed. The line is ours and an
 * invisible native slider lies on top of it, so it works with a mouse, a thumb, a keyboard and a screen
 * reader without looking different in every browser.
 *
 * It moves on its own animation frame and writes to the page directly. React hears about positions
 * only when the conversation changes, which is far too seldom for a line that should glide.
 */
export function Scrubber({ run }: { run: SimRun }) {
  const slider = useRef<HTMLInputElement>(null);
  /** The call was playing when the line was grabbed, so it plays on when it is let go. */
  const wasPlaying = useRef(false);
  const status = usePlayback((state) => state.status);
  // A paused call has no animation frame running. Somebody jumping about in it is what redraws the line.
  const drawnAt = usePlayback((state) => state.playheadMs);
  const { totalMs } = run;

  useEffect(() => {
    const draw = () => {
      const element = slider.current;
      if (!element) return;
      const ms = getPlayheadMs();
      element.value = String(ms);
      element.setAttribute("aria-valuetext", `${clock(ms)} of ${clock(totalMs)}`);
      element.parentElement?.style.setProperty("--played", `${(ms / totalMs) * 100}%`);
    };
    draw();
    if (status !== "playing") return;
    let request = requestAnimationFrame(function next() {
      draw();
      request = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(request);
  }, [status, totalMs, drawnAt]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEPS_MS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    seek(getPlayheadMs() + step);
  };

  const letGo = () => {
    if (wasPlaying.current) resumeRun();
    wasPlaying.current = false;
  };

  return (
    <div className="group relative h-4.5 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-(--ring)">
      {/* Inset by half a native thumb, so the dot sits exactly where the slider thinks it is. */}
      <span aria-hidden="true" className="absolute inset-x-2 top-2 h-0.5 rounded-full bg-edge">
        <span className="absolute inset-y-0 left-0 w-(--played,0%) rounded-full bg-muted" />
        <span className="absolute top-1/2 left-(--played,0%) size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted group-hover:bg-ink" />
      </span>
      <input
        ref={slider}
        type="range"
        aria-label="Position in the call"
        min={0}
        max={totalMs}
        step={1}
        defaultValue={0}
        onKeyDown={onKeyDown}
        onPointerDown={() => {
          wasPlaying.current = status === "playing";
          pauseRun();
        }}
        onPointerUp={letGo}
        onPointerCancel={letGo}
        onChange={(event) => seek(Number(event.target.value))}
        // A thumb needs more than the line. The extra height hangs below it, where nothing else is pressed.
        className="absolute inset-x-0 top-0 m-0 h-4.5 w-full cursor-pointer opacity-0 pointer-coarse:h-11"
      />
    </div>
  );
}
