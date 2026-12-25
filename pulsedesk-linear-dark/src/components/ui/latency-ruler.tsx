"use client";

import { useEffect, useRef } from "react";
import type { Tone } from "@/lib/types";
import { clamp, cn } from "@/lib/utils";

export interface RulerMark {
  id: string;
  /** Offset from zero. */
  atMs: number;
  /** Short: it sits under the tick. */
  label: string;
  tone?: Tone;
  state?: "pending" | "active" | "done";
}

const MARKS: Record<Tone, string> = {
  neutral: "bg-ink",
  info: "bg-ink",
  answered: "bg-answered",
  waiting: "bg-waiting",
  missed: "bg-missed",
};

const HEIGHTS = { sm: 20, md: 32, lg: 48 } as const;

/**
 * The ruler this product is named for: every tick is a tenth of a second.
 *
 * Used live in the simulator, for replay on a contact, and for the 60-second pitch.
 * Pass `startedAt` (performance.now()) to run the needle on the real clock without
 * re-rendering, or `playheadMs` to place it yourself.
 */
export function LatencyRuler({
  label,
  durationMs,
  marks = [],
  playheadMs,
  startedAt,
  minorMs = 100,
  majorMs = 1000,
  size = "md",
  showLabels = size !== "sm",
  className,
}: {
  /** Read out in place of the drawing: "Seven steps in 3.7 seconds". */
  label: string;
  durationMs: number;
  marks?: RulerMark[];
  playheadMs?: number;
  startedAt?: number | null;
  minorMs?: number;
  majorMs?: number;
  size?: keyof typeof HEIGHTS;
  showLabels?: boolean;
  className?: string;
}) {
  const needle = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const place = (ms: number) => {
      const share = clamp(ms / durationMs, 0, 1);
      if (needle.current) needle.current.style.left = `${share * 100}%`;
      if (progress.current) progress.current.style.transform = `scaleX(${share})`;
    };
    if (startedAt === undefined || startedAt === null) {
      place(playheadMs ?? 0);
      return;
    }
    let frame = 0;
    const tick = () => {
      const elapsed = performance.now() - startedAt;
      place(elapsed);
      if (elapsed < durationMs) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [startedAt, playheadMs, durationMs]);

  const height = HEIGHTS[size];
  const ticks = Array.from({ length: Math.floor(durationMs / minorMs) + 1 }, (_, i) => i * minorMs);
  const showNeedle = startedAt !== undefined || playheadMs !== undefined;

  return (
    <div role="img" aria-label={label} className={cn("w-full select-none", className)}>
      <div className="relative" style={{ height }}>
        <div className="absolute inset-x-0 bottom-0 h-px bg-line-strong" />
        <div
          ref={progress}
          className="absolute inset-x-0 bottom-0 h-px origin-left bg-ink"
          style={{ transform: "scaleX(0)" }}
        />
        {ticks.map((at) => {
          const major = at % majorMs === 0;
          const half = at % (majorMs / 2) === 0;
          return (
            <span
              key={at}
              className={cn(
                "absolute bottom-0 w-px -translate-x-1/2",
                major ? "h-1/2 bg-ink-3" : half ? "h-1/3 bg-ink-4" : "h-1/5 bg-ink-4/60",
              )}
              style={{ left: `${(at / durationMs) * 100}%` }}
            />
          );
        })}
        {marks.map((mark) => (
          <span
            key={mark.id}
            className={cn(
              "absolute bottom-0 h-4/5 w-0.5 -translate-x-1/2 rounded-full",
              mark.state === "pending" ? "bg-ink-4" : MARKS[mark.tone ?? "neutral"],
            )}
            style={{ left: `${clamp(mark.atMs / durationMs, 0, 1) * 100}%` }}
          />
        ))}
        {showNeedle && (
          <div ref={needle} className="absolute inset-y-0 -ml-px w-0.5 rounded-full bg-white" />
        )}
      </div>
      {showLabels && (
        <div className="num relative mt-1 h-4 text-2xs text-ink-3">
          {ticks
            .filter((at) => at % majorMs === 0)
            .map((at) => (
              <span
                key={at}
                className={cn(
                  "absolute -translate-x-1/2",
                  at === 0 && "translate-x-0",
                  at + majorMs > durationMs && "-translate-x-full",
                )}
                style={{ left: `${(at / durationMs) * 100}%` }}
              >
                {at / 1000}s
              </span>
            ))}
        </div>
      )}
    </div>
  );
}
