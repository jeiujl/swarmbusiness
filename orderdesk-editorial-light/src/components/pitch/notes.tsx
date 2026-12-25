"use client";

import clsx from "clsx";
import { AppWindow, ChevronLeft, EyeOff, PanelLeft, Pause, Play, X } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { IconButton, KeyHint } from "@/components/ui";
import { TRACKS } from "@/lib/pitch";
import type { Act, Board } from "@/lib/pitch-board";
import { FRAME } from "./frame";
import { PrepCard } from "./prep-card";
import { RunSheet } from "./run-sheet";
import { StepNotes } from "./step-notes";

/** The big button at the foot. It says what comes, so the presenter can already start the sentence. */
function Forward({
  lead,
  title,
  keys,
  primary = false,
  onClick,
}: {
  lead: string;
  title: string;
  keys: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`${lead}: ${title}`}
      onClick={onClick}
      className={clsx(
        "flex min-w-0 flex-1 flex-col rounded-control border px-3 py-1.5 text-left transition-colors duration-150",
        primary
          ? "border-ink bg-ink text-paper hover:bg-ink/88 active:bg-ink"
          : "border-line-2 bg-paper hover:border-edge hover:bg-well active:bg-line",
      )}
    >
      <span className={clsx("flex w-full items-center justify-between text-small", primary ? "text-paper/75" : "text-ink-2")}>
        {lead}
        <KeyHint keys={keys} onInk={primary} />
      </span>
      <span className="font-medium text-pretty">{title}</span>
    </button>
  );
}

/** Everything the presenter sees. The same beside the app and in the second window. */
export function Notes({
  board,
  act,
  place,
  canOpenSecond = false,
  ref,
}: {
  board: Board;
  act: (act: Act) => void;
  place: "beside" | "window";
  canOpenSecond?: boolean;
  ref?: Ref<HTMLElement>;
}) {
  const { phase, track, steps, at, clock } = board;
  const prep = phase === "prep";
  const beside = place === "beside";
  const running = clock.pausedAt === null;
  const next = steps[at + 1];

  const tool = (label: string, icon: ReactNode, does: Act, keys?: string) => (
    <IconButton label={label} icon={icon} keys={keys} onClick={() => act(does)} />
  );

  return (
    <section
      ref={ref}
      aria-label="Presenter"
      tabIndex={-1}
      className={beside ? FRAME : "flex h-full w-full flex-col bg-desk outline-none"}
    >
      <header className="flex h-14 shrink-0 items-center gap-0.5 pr-3 pl-5">
        <h2 className="mr-auto text-body font-semibold">{prep ? "Pitch mode" : TRACKS[track].label}</h2>
        {prep ? null : (
          <>
            {tool(
              running ? "Pause the clock" : "Start the clock again",
              running ? <Pause className="size-4" /> : <Play className="size-4" />,
              { do: running ? "pause" : "resume" },
            )}
            {beside && canOpenSecond
              ? tool("Open notes in a second window", <AppWindow className="size-4" />, { do: "window" })
              : null}
            {beside ? tool("Hide notes", <EyeOff className="size-4" />, { do: "notes", at: "hidden" }, "h") : null}
          </>
        )}
        {beside ? null : tool("Put the notes back beside the app", <PanelLeft className="size-4" />, { do: "notes", at: "open" })}
        {tool(prep ? "Close" : "End pitch", <X className="size-4" />, { do: "end" }, "escape")}
      </header>

      {prep ? null : <RunSheet steps={steps} at={at} clock={clock} />}

      <div
        key={prep ? "prep" : steps[at].id}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-6"
      >
        {prep ? (
          <PrepCard board={board} act={act} canOpenSecond={beside && canOpenSecond} />
        ) : (
          <StepNotes board={board} act={act} />
        )}
      </div>

      <footer className="flex shrink-0 gap-2 border-t border-line px-3 py-3">
        {prep ? null : (
          <button
            type="button"
            aria-label="Back"
            onClick={() => act({ do: "back" })}
            className="flex w-10 shrink-0 items-center justify-center rounded-control border border-line-2 bg-paper text-ink-2 transition-colors duration-150 hover:border-edge hover:bg-well hover:text-ink"
          >
            <ChevronLeft aria-hidden="true" className="size-4" />
          </button>
        )}
        {prep ? (
          <Forward key="next" primary lead="Next" title={steps[0].title} keys="arrowright" onClick={() => act({ do: "next" })} />
        ) : next ? (
          <Forward key="next" lead="Next" title={next.title} keys="arrowright" onClick={() => act({ do: "next" })} />
        ) : (
          // Another button, so that one press too many on Next does not end the show.
          <Forward key="end" lead="End pitch" title="Everything goes back as it was" keys="escape" onClick={() => act({ do: "end" })} />
        )}
      </footer>
    </section>
  );
}
