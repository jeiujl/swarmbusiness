"use client";

import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Popover } from "@/components/ui";
import { clockLabel, dueTimes, elapsed, type Clock } from "@/lib/pitch";
import type { Board } from "@/lib/pitch-board";

const everySecond = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000);
  return () => window.clearInterval(timer);
};

/** Seconds on the clock, kept going while it is on show. */
const useElapsed = (clock: Clock): number =>
  useSyncExternalStore(
    everySecond,
    () => elapsed(clock, Date.now()),
    () => 0,
  );

/** Being a few seconds over is not worth saying. */
const LATE = 10;

/**
 * The show laid out in time. Each step is as long as it should take, and the
 * mark underneath is the clock: left of the dark part is early, right of it late.
 */
export function RunSheet({ steps, at, clock }: Pick<Board, "steps" | "at" | "clock">) {
  const spent = useElapsed(clock);
  const due = dueTimes(steps);
  const total = due.at(-1) ?? 0;
  const late = spent - due[at];
  return (
    <div className="px-5 pb-3">
      <div aria-hidden="true">
        <div className="flex gap-0.5">
          {steps.map(({ id, seconds }, i) => (
            <span
              key={id}
              style={{ flexGrow: seconds }}
              className={clsx("h-1 basis-0 rounded-[1px]", i <= at ? "bg-ink" : "bg-line-2")}
            />
          ))}
        </div>
        <div className="relative mt-0.5 h-1.5">
          <span
            style={{ left: `${Math.min(100, (spent / total) * 100)}%` }}
            className={clsx(
              "drawn-mark absolute top-0 h-1.5 w-0.5 -translate-x-1/2 rounded-full transition-[left] duration-300 ease-linear",
              late > LATE ? "bg-check" : "bg-carbon",
            )}
          />
        </div>
      </div>
      <p className="mt-1 flex justify-between text-small text-ink-2">
        <span>
          <span className="text-ink">{clockLabel(spent)}</span> of {clockLabel(total)}
        </span>
        {clock.pausedAt !== null ? (
          <span>Paused</span>
        ) : late > LATE ? (
          <span className="text-check">{clockLabel(late)} behind</span>
        ) : null}
      </p>
    </div>
  );
}

/** Which step it is, and every other one to jump to. */
export function StepList({ steps, at, onGo }: Pick<Board, "steps" | "at"> & { onGo: (id: string) => void }) {
  const due = dueTimes(steps);
  return (
    <Popover
      label="All steps"
      bare
      className="-ml-1 inline-flex items-center gap-1 rounded-tag px-1 text-small text-ink-2 hover:text-ink touch:min-h-10"
      trigger={
        <>
          Step {at + 1} of {steps.length}
          <ChevronDown aria-hidden="true" className="size-3.5" />
        </>
      }
    >
      {(close) => (
        <ol className="p-1.5">
          {steps.map(({ id, title, seconds }, i) => (
            <li key={id}>
              <button
                type="button"
                data-autofocus={i === at ? true : undefined}
                aria-current={i === at ? "step" : undefined}
                onClick={() => {
                  close();
                  onGo(id);
                }}
                className={clsx(
                  "flex w-full items-baseline gap-2.5 rounded-control px-2.5 py-1.5 text-left hover:bg-well touch:py-2.5",
                  i === at && "bg-well font-medium",
                )}
              >
                <span className="w-4 shrink-0 text-right text-small text-ink-3">{i + 1}</span>
                <span className="min-w-0 flex-1">{title}</span>
                <span className="text-small font-normal text-ink-3">{clockLabel(due[i] - seconds)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Popover>
  );
}
