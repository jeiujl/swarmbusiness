"use client";

import { LatencyRuler, type RulerSegment } from "@/components/ui";
import type { Track } from "@/lib/present";
import type { PitchClock } from "@/lib/present/clock";
import { beatStart, trackLength } from "@/lib/present/track-time";
import { usePosition } from "@/lib/present/use-position";
import { cn } from "@/lib/utils";

/** 72400 -> "1:12" */
function clockTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function PitchTimer({
  track,
  clock,
  isThin = false,
  className,
}: {
  track: Track;
  clock: PitchClock;
  /** A thin bar on a phone has room for the time and no more. */
  isThin?: boolean;
  className?: string;
}) {
  const position = usePosition(clock);
  return (
    <span
      role="timer"
      aria-label="Time"
      data-testid="presenter-timer"
      className={cn("num shrink-0 whitespace-nowrap", className)}
    >
      {clockTime(position)}
      <span className={cn("text-ink-3", isThin && "max-md:hidden")}>
        {" "}
        / {clockTime(trackLength(track.beats))}
      </span>
    </span>
  );
}

/** The pitch on the ruler, one stretch per beat. */
export function PitchRuler({
  track,
  clock,
  onPick,
  className,
}: {
  track: Track;
  clock: PitchClock;
  /** Names the stretches and makes each one a way straight to its page. */
  onPick?: (index: number) => void;
  className?: string;
}) {
  const { beats } = track;
  const { beatIndex, positionMs, runningSince } = clock;
  const segments = beats.map((beat, i): RulerSegment => ({
    id: beat.key,
    startMs: beatStart(beats, i),
    endMs: beatStart(beats, i + 1),
    label: beat.screen,
    state: i === beatIndex ? "active" : i < beatIndex ? "done" : "pending",
  }));
  return (
    <div className={cn("@container relative", className)}>
      <LatencyRuler
        className={cn(onPick && "@sm:pt-3.5")}
        label={`Part ${beatIndex + 1} of ${beats.length}, ${beats[beatIndex].screen}`}
        durationMs={trackLength(beats)}
        minorMs={1000}
        majorMs={10_000}
        size="sm"
        segments={segments}
        startedAt={runningSince === null ? undefined : runningSince - positionMs}
        playheadMs={runningSince === null ? positionMs : undefined}
      />
      {/* On a phone these would be slimmer than a thumb. Back and Next do the same. */}
      {onPick && (
        <div className="absolute inset-0 hidden text-2xs leading-3.5 @sm:flex pointer-coarse:-inset-y-2">
          {beats.map((beat, i) => (
            <button
              key={beat.key}
              type="button"
              aria-label={`Go to ${beat.screen}`}
              aria-current={i === beatIndex ? "step" : undefined}
              onClick={() => onPick(i)}
              style={{ flexGrow: beat.seconds }}
              className={cn(
                "flex min-w-0 basis-0 items-start rounded-xs hover:bg-hover hover:text-ink",
                i === beatIndex ? "text-ink" : "text-ink-3",
              )}
            >
              <span className="whitespace-nowrap">{beat.screen}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
