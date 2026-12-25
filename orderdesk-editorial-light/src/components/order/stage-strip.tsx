"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { STAGES } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { EngineResult } from "@/lib/types";
import { GUTTER } from "./issue-frame";

/** "read in 6 ms". What this browser measured, all five stages together. */
export const readIn = (ms: number) => `read in ${ms < 1 ? "under 1" : Math.round(ms)} ms`;

/** What each stage found, in its own words. Fills in left to right as the work is shown. */
export function StageStrip({ result: { stages: reports, ms }, stage }: { result: EngineResult; stage: number }) {
  const running = stage < STAGES.length;
  const now = STAGES[Math.min(stage, STAGES.length - 1)];
  return (
    <section
      data-tour={TOUR.stages}
      aria-label="How it was read"
      className={clsx("border-y border-line bg-desk py-3", GUTTER)}
    >
      <ol className="grid grid-cols-5 gap-x-3">
        {STAGES.map(({ id, label }, i) => {
          const done = stage > i;
          const report = reports.find((r) => r.id === id);
          return (
            <li key={id} aria-current={stage === i ? "step" : undefined} className="min-w-0">
              <span className="block h-0.5 overflow-hidden rounded-full bg-line-2">
                <span
                  className={clsx(
                    "block h-full origin-left bg-ink transition-transform ease-settle",
                    done ? "scale-x-100 duration-200" : stage === i ? "scale-x-75 duration-700" : "scale-x-0 duration-0",
                  )}
                />
              </span>
              <span
                className={clsx(
                  "mt-1.5 flex items-center gap-1 text-small font-medium",
                  done || stage === i ? "text-ink" : "text-ink-3",
                )}
              >
                {label}
                {done ? <Check role="img" aria-label="Done" strokeWidth={2.5} className="size-3 text-ink-3 @max-lg/order:hidden" /> : null}
              </span>
              <span
                className={clsx(
                  "text-micro text-pretty text-ink-2 transition-opacity duration-200 @max-lg/order:hidden",
                  done ? "block" : "invisible block",
                )}
              >
                {report?.summary}
              </span>
            </li>
          );
        })}
      </ol>
      {/* Five columns of sentences do not fit a phone, so the latest one stands for all. */}
      <p className="mt-1 text-micro text-ink-2 @min-lg/order:hidden">
        {running ? `${now.label}...` : `${reports.map((r) => r.summary).join(". ")}, ${readIn(ms)}.`}
      </p>
    </section>
  );
}
