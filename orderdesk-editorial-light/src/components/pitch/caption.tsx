"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, NotebookText, X } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Tooltip } from "@/components/ui";
import type { Act, Board } from "@/lib/pitch-board";
import { useStage } from "./director";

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

/** With the notes out of sight, the one thing to notice, set like the caption of a film. */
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
  const low = useStage((s) => s.low);
  const last = at === steps.length - 1;
  return (
    <section
      ref={ref}
      aria-label="Presenter"
      tabIndex={-1}
      className={clsx(
        "pointer-events-none fixed inset-x-4 z-30 flex justify-center outline-none lg:left-60 print:hidden",
        low ? "top-18 lg:top-6" : "bottom-6",
      )}
    >
      <div className="pointer-events-auto flex max-w-[640px] items-center gap-4 rounded-panel bg-ink py-2.5 pr-2.5 pl-5 text-paper shadow-pop">
        {status === "away" ? (
          // What it would point at is on another page.
          <button
            type="button"
            onClick={() => act({ do: "again" })}
            className="rounded-tag text-body text-paper/85 underline decoration-paper/40 underline-offset-4 hover:text-paper touch:min-h-10"
          >
            Take me back
          </button>
        ) : (
          <p className="min-w-0 text-lead text-pretty">{notice}</p>
        )}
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
      </div>
    </section>
  );
}
