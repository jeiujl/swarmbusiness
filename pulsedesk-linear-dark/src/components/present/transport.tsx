"use client";

import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import type { PitchPhase } from "@/lib/present/clock";
import { cn } from "@/lib/utils";

const MAIN = {
  ready: { label: "Start", icon: Play, hotkey: "space" },
  running: { label: "Pause", icon: Pause, hotkey: "space" },
  paused: { label: "Continue", icon: Play, hotkey: "space" },
  overtime: { label: "Finish", icon: Pause, hotkey: "space" },
  finished: { label: "Start again", icon: RotateCcw, hotkey: "r" },
} as const;

/** Back, start or pause, next: the same three places whatever the clock is doing. */
export function Transport({
  phase,
  isThin = false,
  className,
  onPlayPause,
  onRestart,
  onPrevious,
  onNext,
}: {
  phase: PitchPhase;
  /** Small and quiet, for when the owner can see the bar. */
  isThin?: boolean;
  className?: string;
  onPlayPause: () => void;
  onRestart: () => void;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const { label, icon, hotkey } = MAIN[phase];
  const main = {
    hotkey,
    onClick: phase === "finished" ? onRestart : onPlayPause,
    "data-testid": "presenter-toggle",
  };
  if (isThin) {
    return (
      <div className="flex shrink-0 items-center gap-0.5">
        <IconButton icon={ChevronLeft} label="Back" hotkey="arrowleft" onClick={onPrevious} />
        <IconButton icon={icon} label={label} {...main} />
        <IconButton
          icon={ChevronRight}
          label="Next"
          hotkey="arrowright"
          disabled={phase === "finished"}
          onClick={onNext}
        />
      </div>
    );
  }
  return (
    <div className={cn("flex shrink-0 items-center gap-2 max-md:*:h-11", className)}>
      <Button className="max-lg:flex-1" hotkey="arrowleft" onClick={onPrevious}>
        Back
      </Button>
      <Button
        variant={phase === "ready" || phase === "paused" ? "primary" : "secondary"}
        className="min-w-36 max-lg:flex-2"
        {...main}
      >
        {label}
      </Button>
      <Button
        className="max-lg:flex-1"
        hotkey="arrowright"
        disabled={phase === "finished"}
        onClick={onNext}
      >
        Next
      </Button>
    </div>
  );
}
