"use client";

import { useEffect, useState } from "react";

/**
 * Plays something that already happened, at the speed it happened. The ruler moves
 * its own needle; this only says which moments have been passed.
 */
export function useReplay(moments: readonly number[], totalMs: number) {
  /** Set while playing. */
  const [startedAt, setStartedAt] = useState<number | null>(null);
  /** The last moment passed, or where someone dragged the needle. */
  const [playheadMs, setPlayheadMs] = useState(totalMs);
  const schedule = moments.join();

  useEffect(() => {
    if (startedAt === null) return;
    const wait = (ms: number) => Math.max(0, ms - (performance.now() - startedAt));
    const timers = schedule
      .split(",")
      .map(Number)
      .map((ms) => setTimeout(() => setPlayheadMs(ms), wait(ms)));
    timers.push(
      setTimeout(() => {
        setPlayheadMs(totalMs);
        setStartedAt(null);
      }, wait(totalMs)),
    );
    return () => timers.forEach(clearTimeout);
  }, [startedAt, schedule, totalMs]);

  return {
    startedAt,
    playheadMs,
    isPlaying: startedAt !== null,
    play: () => {
      setPlayheadMs(0);
      setStartedAt(performance.now());
    },
    /** Stops, and shows this moment. */
    scrub: (ms: number) => {
      setStartedAt(null);
      setPlayheadMs(ms);
    },
  };
}
