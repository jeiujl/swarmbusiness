"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import { isAdded } from "@/lib/added-lines";
import { stagesNow } from "@/lib/stages";
import { STAGES } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { EngineResult, StageId, WorkingOrder } from "@/lib/types";
import { GUTTER } from "./issue-frame";

/** "read in 6 ms". What this browser measured, all five stages together. */
export const readIn = (ms: number) => `read in ${ms < 1 ? "under 1" : Math.round(ms)} ms`;

const sentence = (words: string) => words[0].toUpperCase() + words.slice(1);

/** What each stage found, in its own words. Fills in left to right as the work is shown. */
export function StageStrip({ result, order, stage }: { result: EngineResult; order: WorkingOrder; stage: number }) {
  const { ms } = result;
  const reports = stagesNow(result, order);
  const running = stage < STAGES.length;
  const read = result.lines.filter((line) => !isAdded(line) && !line.leftOff);
  const priced = order.lines.some(({ sku, removed }) => sku && !removed);
  // Said in one breath, "None needed" and "Nothing to check" mean nothing.
  const saysSomething: Record<StageId, boolean> = {
    read: true,
    match: read.length > 0,
    stock: priced,
    substitute: order.lines.some(({ offer, substituted, removed }) => (offer || substituted) && !removed),
    margin: priced,
  };
  const worthSaying = reports.filter(({ id }) => saysSomething[id]);
  const told = `${[...worthSaying.map((r) => r.summary), sentence(readIn(ms))].join(". ")}.`;
  const now = STAGES[Math.min(stage, STAGES.length - 1)];
  return (
    <section
      data-tour={TOUR.stages}
      aria-label="How it was read"
      className={clsx("border-y border-line bg-desk py-3", GUTTER)}
    >
      {/* "Substitute" is wider than a fifth of a phone. */}
      <ol className="grid grid-cols-[1fr_1fr_1fr_1.2fr_1fr] gap-x-3 @min-lg/order:grid-cols-5">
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
        {running ? `${now.label}...` : told}
      </p>
    </section>
  );
}
