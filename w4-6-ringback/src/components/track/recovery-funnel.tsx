import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { count as formatCount } from "@/lib/format";
import { TRACK_LABEL } from "@/lib/labels";
import { TRACK_STAGES, type TrackStage } from "@/lib/types";
import { Lamp } from "../ui/lamp";

export interface RecoveryFunnelProps {
  /** How many missed calls got as far as each station. */
  counts: Record<TrackStage, number>;
  /** A few words under a station: "18 never replied". */
  notes?: Partial<Record<TrackStage, string>>;
  className?: string;
}

/**
 * The recovery track over a whole month, for a Panel. The pipe between two stations is as thick as the
 * share of missed calls that made it through, so the pale gap around it is the calls that did not.
 */
export function RecoveryFunnel({ counts, notes = {}, className }: RecoveryFunnelProps) {
  return (
    <div className={cn("@container", className)}>
      <ol
        aria-label="How far the missed calls got"
        className="grid @xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(5.5rem,auto)]"
      >
        {TRACK_STAGES.map((stage, index) => {
          const next = TRACK_STAGES[index + 1];
          const reached = counts[stage];
          return (
            <li
              key={stage}
              className="relative pb-5 pl-11 last:pb-0 @xl:pt-9 @xl:pr-4 @xl:pb-0 @xl:pl-0 @xl:last:pr-0"
            >
              {next && <Pipe share={counts.missed > 0 ? counts[next] / counts.missed : 0} />}
              <Lamp
                tone={reached === 0 ? "off" : stage === "missed" ? "red" : "green"}
                size="xl"
                className={cn(
                  "absolute top-0.5 left-0 z-10 @xl:top-0",
                  reached === 0 && "bg-white",
                )}
              />
              <p className="flex items-baseline gap-2 font-display font-bold @xl:block">
                <span className="min-w-9 text-3xl leading-[0.9] @xl:block">
                  {formatCount(reached)}
                </span>
                <span className="text-lg leading-tight font-semibold @xl:mt-1.5 @xl:block">
                  {TRACK_LABEL[stage]}
                </span>
              </p>
              {notes[stage] && <p className="mt-1 text-sm text-muted">{notes[stage]}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Runs from the middle of one lamp to the middle of the next: down on a phone, across on a desk. Even
 * one call in a thousand still shows as a trickle.
 */
function Pipe({ share }: { share: number }) {
  return (
    <span
      aria-hidden="true"
      style={{ "--flow": share > 0 ? `max(2px, ${share * 100}%)` : 0 } as CSSProperties}
      className="absolute top-3.5 -bottom-3.5 left-[3px] flex w-[18px] justify-center bg-steel-100 @xl:top-[3px] @xl:right-[-12px] @xl:bottom-auto @xl:left-3 @xl:h-[18px] @xl:w-auto @xl:items-center"
    >
      <span className="h-full w-(--flow) bg-lamp-green @xl:h-(--flow) @xl:w-full" />
    </span>
  );
}
