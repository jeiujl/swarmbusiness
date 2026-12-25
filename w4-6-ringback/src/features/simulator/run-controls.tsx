"use client";

import { Pause, PhoneMissed, Play, RotateCcw, SkipForward } from "lucide-react";
import { useRef } from "react";
import type { MouseEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Segmented } from "@/components/ui/toggles";
import { callsHref } from "@/lib/call-filters";
import { cn } from "@/lib/cn";
import {
  PLAYBACK_SPEEDS,
  restartRun,
  setSpeed,
  skipToEnd,
  togglePlayback,
  usePlayback,
} from "./playback";
import { Scrubber } from "./scrubber";

const SPEEDS = PLAYBACK_SPEEDS.map((speed) => ({ value: String(speed), label: `${speed}x` }));

/** Two clicks this close together were one double-click on the big key. */
const DOUBLE_CLICK_MS = 500;

/**
 * The key, and whatever takes its place while a call is played and after it. The box keeps one size
 * through all three, and the main button is always the same element, so neither the page nor the
 * keyboard focus moves when the run starts or ends. While a call plays it sits at the right-hand end,
 * under the pointer that has just pressed the key.
 */
export function RunControls({ onStart }: { onStart: () => void }) {
  const status = usePlayback((state) => state.status);
  const run = usePlayback((state) => state.run);
  const startedAt = useRef(-Infinity);
  const started = status === "playing" || status === "paused";

  const main = {
    idle: { label: "Simulate missed call", icon: PhoneMissed },
    playing: { label: "Pause", icon: Pause },
    paused: { label: "Resume", icon: Play },
    done: { label: "Play it again", icon: RotateCcw },
  }[status];

  const press = (event: MouseEvent) => {
    if (!started) startedAt.current = event.timeStamp;
    if (status === "idle") onStart();
    else togglePlayback();
  };

  // The second half of a double-click, or a held Enter key, would land on whatever replaced the key.
  const ignoreEcho = (event: MouseEvent) => {
    if (event.detail === 1 || event.timeStamp - startedAt.current > DOUBLE_CLICK_MS) return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div
      role="group"
      aria-label="Play the call"
      onClickCapture={ignoreEcho}
      className="flex h-14.5 flex-col justify-between pointer-coarse:h-17"
    >
      <div className="flex items-center justify-end gap-1.5 md:gap-2">
        {started && <SpeedPicker />}
        {started && <IconButton label="Start over" icon={RotateCcw} onClick={() => restartRun()} />}
        {started && <IconButton label="Skip to the end" icon={SkipForward} onClick={skipToEnd} />}
        <Button
          variant={status === "idle" ? "primary" : "secondary"}
          size={status === "idle" ? "lg" : "md"}
          icon={main.icon}
          onClick={press}
          className={cn(
            "flex-1",
            status === "idle" ? "xl:flex-none pointer-coarse:h-17" : "max-md:px-2.5",
          )}
        >
          {main.label}
        </Button>
        {status === "done" && run && <NextSteps callId={run.call.id} hasJob={run.job !== null} />}
      </div>
      {run && <Scrubber run={run} />}
    </div>
  );
}

function SpeedPicker() {
  const speed = usePlayback((state) => state.speed);
  return (
    <Segmented
      label="Speed"
      value={String(speed)}
      options={SPEEDS}
      onChange={(value) => {
        const picked = PLAYBACK_SPEEDS.find((each) => String(each) === value);
        if (picked) setSpeed(picked);
      }}
    />
  );
}

/**
 * Where to go from here. With a job that is the board; without one, the log is all there is to see.
 * Below 1024px there is no room for both, and the way to the log is at the end of the page.
 */
function NextSteps({ callId, hasJob }: { callId: string; hasJob: boolean }) {
  const log = callsHref({}, callId);
  if (!hasJob) {
    return (
      <ButtonLink href={log} variant="primary" className="flex-1 max-md:px-2.5">
        Read the call in the log
      </ButtonLink>
    );
  }
  return (
    <>
      <ButtonLink href={log} className="max-lg:hidden">
        Read the call<span className="sr-only"> in the log</span>
      </ButtonLink>
      <ButtonLink href="/board" variant="primary" className="flex-1 max-md:px-2.5">
        Open the board
      </ButtonLink>
    </>
  );
}
