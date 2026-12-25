"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Counts the seconds a visitor really spends checking a job, which is what the statement
 * prints as human review. Call `start` when the result is on screen and `stop` when they
 * approve it. It holds while the tab is hidden, and while `paused` is true: pass that when
 * the demo is scrolled out of view.
 */
export function useReviewClock({ paused = false }: { paused?: boolean } = {}) {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  /** Milliseconds counted before the current stretch. */
  const banked = useRef(0);
  /** When the current stretch began, or null while the clock is holding. */
  const since = useRef<number | null>(null);

  const read = useCallback(
    () => banked.current + (since.current === null ? 0 : performance.now() - since.current),
    [],
  );

  useEffect(() => {
    if (!running) return;
    const settle = () => {
      const counting = !paused && !document.hidden;
      if (counting && since.current === null) {
        since.current = performance.now();
      } else if (!counting && since.current !== null) {
        banked.current = read();
        since.current = null;
      }
    };
    settle();
    const timer = window.setInterval(() => setSeconds(Math.floor(read() / 1000)), 250);
    document.addEventListener("visibilitychange", settle);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", settle);
    };
  }, [running, paused, read]);

  const start = useCallback(() => {
    banked.current = 0;
    since.current = null;
    setSeconds(0);
    setRunning(true);
  }, []);

  /** Stops the clock and returns the whole seconds spent, never less than one. */
  const stop = useCallback(() => {
    const total = Math.max(1, Math.round(read() / 1000));
    since.current = null;
    setSeconds(total);
    setRunning(false);
    return total;
  }, [read]);

  const reset = useCallback(() => {
    banked.current = 0;
    since.current = null;
    setSeconds(0);
    setRunning(false);
  }, []);

  return { seconds, running, start, stop, reset };
}
