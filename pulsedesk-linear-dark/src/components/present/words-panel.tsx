"use client";

import { AppWindow, MousePointer2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { type Track, type TrackBeat, usePresentation } from "@/lib/present";
import { openNotesWindow } from "@/lib/present/notes-host";
import { currentLine } from "@/lib/present/pacing";
import { currentRun } from "@/lib/present/run-window";
import { numbersBeat } from "@/lib/present/track";
import { beatStart } from "@/lib/present/track-time";
import { usePosition } from "@/lib/present/use-position";
import { ROUTES } from "@/lib/routes";
import { useSim } from "@/lib/sim";
import { usePulse } from "@/lib/store";
import { cn } from "@/lib/utils";
import { copyDemoLink, copyLinkLabel } from "./copy-link";
import { PlaceMark, SpokenWords } from "./spoken-words";

/** Everything the caller reads from the bar. Every beat is as tall as the longest, so it never jumps. */
export function WordsPanel({ track }: { track: Track }) {
  const beatIndex = usePresentation((state) => state.beatIndex);
  const finished = usePresentation((state) => state.phase === "finished");
  return (
    <div className="grid grid-cols-1">
      {track.beats.map((beat, i) => {
        const isNow = !finished && i === beatIndex;
        return (
          <div
            key={beat.key}
            className={cn("col-start-1 row-start-1", !isNow && "max-md:hidden md:invisible")}
          >
            {isNow ? (
              <LiveBeat beat={beat} startsAtMs={beatStart(track.beats, i)} />
            ) : (
              <Beat beat={beat} current={0} />
            )}
          </div>
        );
      })}
      {finished && <Closing track={track} />}
    </div>
  );
}

/** Follows the clock on its own, so the rest of the bar stays still. */
function LiveBeat({ beat, startsAtMs }: { beat: TrackBeat; startsAtMs: number }) {
  const clock = usePresentation();
  useSim((state) => state.status);
  const position = usePosition(clock);
  const current = currentLine(beat, position - startsAtMs, currentRun());
  return (
    <Beat beat={beat} current={current} isLive isHeld={clock.hold !== null}>
      <Advice beat={beat} />
    </Beat>
  );
}

function Beat({
  beat,
  current,
  isLive = false,
  isHeld = false,
  children,
}: {
  beat: TrackBeat;
  current: number | null;
  isLive?: boolean;
  /** A phone has one line above the words. Why the clock stopped matters more than the title. */
  isHeld?: boolean;
  children?: ReactNode;
}) {
  const isQuiet = current === null;
  return (
    <section aria-label={beat.title}>
      <div className="gap-x-6 text-sm text-ink-2 md:flex">
        <h2
          className={cn(
            "relative shrink-0 pl-3.5 font-medium md:w-64",
            isQuiet && "text-ink",
            isHeld && "max-md:sr-only",
          )}
        >
          {isQuiet && <PlaceMark />}
          {isQuiet ? "Say nothing until it is done" : beat.title}
        </h2>
        {children}
      </div>
      <SpokenWords
        beat={beat}
        current={current}
        className="mt-0.5 max-w-[69rem] text-lg md:text-xl"
        {...(isLive && { "data-testid": "presenter-say" })}
      />
    </section>
  );
}

/** One thing at a time: why the clock stopped, a warning before the start, or what to point at. */
function Advice({ beat }: { beat: TrackBeat }) {
  const phase = usePresentation((state) => state.phase);
  const hold = usePresentation((state) => state.hold);
  return (
    <>
      <p role="status" className="text-ink empty:absolute max-md:pl-3.5">
        {hold === "left-pitch" && `Paused. Continue goes back to ${beat.screen}`}
        {hold === "using-page" && "Paused while you use the page"}
      </p>
      {!hold && <Pointer cue={beat.cue} isReady={phase === "ready"} />}
    </>
  );
}

function Pointer({ cue, isReady }: { cue: string; isReady: boolean }) {
  if (isReady) {
    return (
      <div className="flex items-center gap-3 max-md:hidden pointer-coarse:hidden">
        <p>Sharing your screen? They can read this too.</p>
        <Button size="sm" icon={AppWindow} className="-my-1.5" onClick={openNotesWindow}>
          Open notes in a window
        </Button>
      </div>
    );
  }
  return (
    <p className="flex min-w-0 gap-1.5 max-md:hidden">
      <MousePointer2 aria-label="On screen:" className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
      {cue}
    </p>
  );
}

/** Sixty seconds are over: the question to ask, and what to do with the answer. */
function Closing({ track }: { track: Track }) {
  const router = useRouter();
  const goTo = usePresentation((state) => state.goTo);
  const verticalId = usePulse((state) => state.verticalId);
  const prospect = usePulse((state) => state.prospect);
  return (
    <section
      aria-label="Closing question"
      className="col-start-1 row-start-1 flex flex-col gap-3"
    >
      <div>
        <h2 className="text-sm font-medium text-ink-2">Ask this, then wait for the answer</h2>
        <p
          data-testid="presenter-say"
          className="mt-0.5 max-w-[69rem] text-lg font-medium text-pretty md:text-xl"
        >
          {track.beats.at(-1)?.say.at(-1)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 max-md:*:flex-1">
        <Button onClick={() => router.push(ROUTES.scripts)}>Answer objections</Button>
        <Button onClick={() => goTo(numbersBeat(track))}>Use their numbers</Button>
        <Button onClick={() => void copyDemoLink(verticalId, prospect)}>
          {copyLinkLabel(prospect.business)}
        </Button>
      </div>
    </section>
  );
}
