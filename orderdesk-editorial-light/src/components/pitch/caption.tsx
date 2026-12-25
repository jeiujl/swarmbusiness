"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, NotebookText, X } from "lucide-react";
import { useLayoutEffect, type ReactNode, type Ref } from "react";
import { Tooltip } from "@/components/ui";
import type { Act, Board } from "@/lib/pitch-board";

/** A control the audience need not notice until the presenter reaches for it. */
function Quiet({
  label,
  keys,
  icon,
  onClick,
  disabled,
}: {
  label: string;
  keys?: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip text={label} keys={keys}>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className="flex size-8 items-center justify-center rounded-control text-paper/70 transition-colors hover:bg-paper/15 hover:text-paper focus-visible:text-paper disabled:pointer-events-none disabled:opacity-30 touch:size-10"
      >
        {icon}
      </button>
    </Tooltip>
  );
}

/** Shortens the app by the height of the caption. On a small screen the caption is simply the last thing in the column. */
const ROOM = "lg:not-print:pb-16";

/**
 * With the notes out of sight, the one thing to notice, set under the app the way
 * subtitles are set under a film. It has a strip of its own, so it covers nothing.
 */
export function Caption({
  board,
  act,
  ref,
}: {
  board: Board;
  act: (act: Act) => void;
  ref?: Ref<HTMLElement>;
}) {
  const { steps, at, notice, status } = board;
  const last = at === steps.length - 1;

  useLayoutEffect(() => {
    const app = document.getElementById("main")?.parentElement;
    app?.classList.add(ROOM);
    return () => app?.classList.remove(ROOM);
  }, []);

  return (
    <section
      ref={ref}
      aria-label="Presenter"
      tabIndex={-1}
      className={clsx(
        "flex shrink-0 items-center gap-4 bg-ink py-2 pr-3 pl-5 text-paper outline-none print:hidden",
        "lg:fixed lg:inset-x-0 lg:bottom-0 lg:h-16 lg:pl-35",
      )}
    >
      <p className="min-w-0 flex-1 text-lead text-balance lg:text-center">
        {status === "away" ? (
          // What it would point at is on another page.
          <button
            type="button"
            onClick={() => act({ do: "again" })}
            className="rounded-tag underline decoration-paper/40 underline-offset-4 hover:decoration-paper touch:min-h-10"
          >
            Take me back
          </button>
        ) : (
          notice
        )}
      </p>
      <div className="flex shrink-0">
        <Quiet
          label="Back"
          keys="arrowleft"
          icon={<ChevronLeft className="size-4" />}
          disabled={at === 0}
          onClick={() => act({ do: "back" })}
        />
        {last ? (
          <Quiet key="end" label="End pitch" keys="escape" icon={<X className="size-4" />} onClick={() => act({ do: "end" })} />
        ) : (
          <Quiet
            key="next"
            label={`Next: ${steps[at + 1].title}`}
            keys="arrowright"
            icon={<ChevronRight className="size-4" />}
            onClick={() => act({ do: "next" })}
          />
        )}
        <Quiet
          label="Show the notes"
          keys="h"
          icon={<NotebookText className="size-4" />}
          onClick={() => act({ do: "notes", at: "open" })}
        />
      </div>
    </section>
  );
}
