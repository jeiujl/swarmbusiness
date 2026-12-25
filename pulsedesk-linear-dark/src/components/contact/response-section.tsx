"use client";

import { Play } from "lucide-react";
import { Button, LatencyRuler } from "@/components/ui";
import { latency } from "@/lib/format";
import { useBusiness, useFill, useLeadEvents } from "@/lib/store";
import type { Lead, TimelineEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Section } from "./section";
import { useReplay } from "./use-replay";

type AiStep = Extract<TimelineEvent, { kind: "ai_step" }>;

/** "0.2s". Two of these under each other line up. */
const offset = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function Replay({ lead, steps, totalMs }: { lead: Lead; steps: AiStep[]; totalMs: number }) {
  const { agentName } = useBusiness();
  const fill = useFill();
  const { startedAt, playheadMs, isPlaying, play, scrub } = useReplay(
    steps.map(({ atMs }) => atMs),
    totalMs,
  );
  return (
    <Section
      title={`First reply in ${latency(totalMs)}`}
      actions={
        <Button variant="ghost" size="sm" icon={Play} onClick={play}>
          {isPlaying ? "Start again" : "Replay"}
        </Button>
      }
    >
      <p className="text-pretty text-ink-2">
        What {agentName}, AI, did before the first text went out, at the speed it happened.
      </p>
      <LatencyRuler
        label="First reply, moment by moment"
        durationMs={totalMs}
        startedAt={startedAt}
        playheadMs={playheadMs}
        marks={steps.map(({ id, atMs, label }, i) => ({
          id,
          atMs,
          label,
          tone: i === steps.length - 1 ? "answered" : "info",
          state: atMs <= playheadMs ? "done" : "pending",
        }))}
        onScrub={scrub}
        className="mt-1 [&>[aria-hidden]:first-child]:hidden"
      />
      <ol className="mt-1">
        {steps.map(({ id, label, detail, atMs }) => (
          <li
            key={id}
            className={cn(
              "flex gap-3 border-t py-1.5 transition-opacity duration-160",
              atMs > playheadMs && "opacity-35",
            )}
          >
            <span className="num w-9 shrink-0 text-ink-3">{offset(atMs)}</span>
            <span className="min-w-0">
              {fill(label, lead)}
              <span className="block text-xs text-ink-3">{fill(detail, lead)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/** How the AI's first reply went, played back from the steps it took. Nothing when it was not the AI. */
export function ResponseSection({ lead }: { lead: Lead }) {
  const events = useLeadEvents(lead.id);
  const steps = events.filter((event): event is AiStep => event.kind === "ai_step");
  if (lead.firstResponseMs === null || steps.length === 0) return null;
  return <Replay lead={lead} steps={steps} totalMs={lead.firstResponseMs} />;
}
