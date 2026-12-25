"use client";

import { AppWindow, Captions, RotateCcw, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, IconButton } from "@/components/ui";
import { usePresentation } from "@/lib/present";
import { openNotesWindow, useNotesWindow } from "@/lib/present/notes-host";
import { useTrack } from "@/lib/present/use-track";
import { cn } from "@/lib/utils";
import { PitchRuler, PitchTimer } from "./pitch-progress";
import { Transport } from "./transport";
import { useInterruptions } from "./use-interruptions";
import { useDockHeight, usePitchPage } from "./use-pitch-page";
import { toggleWords, usePresenterKeys } from "./use-presenter-keys";
import { WordsPanel } from "./words-panel";

/** An icon beside its key. Touch screens hide the key, which leaves too little for a thumb. */
const ICON_ONLY = "px-2 pointer-coarse:min-w-10";

/** The words, the clock and the controls, across the bottom of the screen while presenting. */
export function PresenterBar() {
  const track = useTrack();
  const clock = usePresentation();
  const notesOpen = useNotesWindow((state) => state.isOpen);
  const isThin = clock.wordsHidden || notesOpen;
  const region = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  usePitchPage(region);
  useDockHeight(bar);
  useInterruptions();
  usePresenterKeys();
  useEffect(() => {
    region.current?.focus({ preventScroll: true });
    return () => document.getElementById("main")?.focus({ preventScroll: true });
  }, []);

  return (
    <aside
      ref={region}
      tabIndex={-1}
      aria-label="Presenter"
      data-testid="presenter-overlay"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-raised pb-(--safe-bottom) outline-hidden"
    >
      <div ref={bar} className={cn("px-4 md:px-6", isThin ? "py-1.5" : "py-2.5")}>
        {!isThin && <WordsPanel track={track} />}
        <div
          className={cn(
            "flex items-center gap-x-3",
            !isThin && "mt-2 gap-y-1.5 max-lg:flex-wrap-reverse",
          )}
        >
          <Transport
            phase={clock.phase}
            isThin={isThin}
            className="max-lg:w-full"
            onPlayPause={clock.playPause}
            onRestart={clock.restart}
            onPrevious={clock.previous}
            onNext={clock.next}
          />
          <PitchRuler
            track={track}
            clock={clock}
            onPick={isThin ? undefined : clock.goTo}
            className={cn("min-w-0 flex-1", isThin && "max-md:hidden")}
          />
          <PitchTimer track={track} clock={clock} isThin={isThin} className="text-base" />
          <div className="ml-auto flex shrink-0 items-center">
            <Button
              variant="ghost"
              icon={RotateCcw}
              hotkey="r"
              className={cn(
                ICON_ONLY,
                (clock.phase === "ready" || clock.phase === "finished") && "invisible",
              )}
              onClick={clock.restart}
            >
              <span className="sr-only">Start again</span>
            </Button>
            {!notesOpen && (
              <>
                <IconButton
                  icon={AppWindow}
                  label="Open notes in a window"
                  className="max-md:hidden pointer-coarse:hidden"
                  onClick={openNotesWindow}
                />
                <Button
                  variant="ghost"
                  icon={Captions}
                  hotkey="n"
                  className={ICON_ONLY}
                  onClick={toggleWords}
                >
                  <span
                    className={cn(isThin && clock.phase === "ready" ? "max-md:sr-only" : "sr-only")}
                  >
                    {isThin ? "Show the words" : "Hide the words"}
                  </span>
                </Button>
              </>
            )}
            <Button
              variant="ghost"
              icon={X}
              hotkey="escape"
              className={ICON_ONLY}
              onClick={clock.stop}
            >
              <span className="sr-only">Stop presenting</span>
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
