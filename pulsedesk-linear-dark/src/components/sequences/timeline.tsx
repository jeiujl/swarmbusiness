"use client";

import { Mail, MessageSquare, Pencil, Phone, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/ui";
import { slotLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { Lead, Sequence, SequenceChannel, SequenceStep } from "@/lib/types";
import { cn } from "@/lib/utils";
import { heldBecause } from "./held";
import { passageOf, type StepStanding } from "./passage";
import { CHANNEL_LABELS, whenInSentence } from "./sequence-words";
import { StepWords } from "./step-words";
import { type Wait, timelineScale } from "./timeline-scale";
import { sinceStart, waitWords } from "./wait";

const ICONS: Record<SequenceChannel, LucideIcon> = {
  sms: MessageSquare,
  email: Mail,
  call_task: Phone,
};

/** Time since the start, the ruler, and what happens there. */
const ROW = "grid grid-cols-[2rem_0.875rem_minmax(0,1fr)] gap-x-3 md:grid-cols-[2.25rem_0.875rem_minmax(0,1fr)]";

/* Room a line of text needs inside a wait, in px at the normal text size. */
const LINE = 20;

/** The line everything stands on. `lit` is how far the chosen person has come, 0 to 1. */
function Spine({ lit }: { lit: number }) {
  return (
    <>
      <span className="absolute inset-y-0 right-0 w-px bg-white/20 forced-colors:bg-[GrayText]" />
      <span
        className="absolute top-0 right-0 w-px bg-ink forced-colors:bg-[CanvasText]"
        style={{ height: `${lit * 100}%` }}
      />
    </>
  );
}

const PIN: Record<StepStanding["state"], string> = {
  sent: "border-ink bg-ink",
  next: "border-ink bg-canvas",
  later: "border-ink-4 bg-canvas",
  would: "border-ink-3 bg-canvas",
  held: "border-ink-4 bg-canvas",
  never: "border-ink-4 bg-canvas",
};

function Pin({ state }: { state: StepStanding["state"] }) {
  return (
    <span
      className={cn(
        "absolute top-1.5 right-0 size-2.25 translate-x-1/2 rounded-full border-[1.5px]",
        PIN[state],
      )}
    />
  );
}

/** Silence, drawn to scale. */
function Silence({ wait, waited, isNow }: { wait: Wait; waited: number; isNow: boolean }) {
  const { height, minutes, ticks } = wait;
  const now = waited * height;
  /* The length of the wait stands in the middle, or out of the way of "Now". */
  const middle = !isNow ? 0.5 : waited > 0.5 ? 0.25 : 0.75;
  const hasRoom = height >= (isNow ? LINE * 2.5 : LINE * 1.2);
  return (
    <div
      aria-hidden
      className={cn(ROW, "transition-[height] duration-160 ease-snap motion-reduce:transition-none")}
      style={{ height: `${height / 16}rem` }}
    >
      <span />
      <span className="relative">
        <svg className="absolute inset-0 size-full" shapeRendering="crispEdges">
          {ticks.map(({ at, isLong }) => (
            <line
              key={at}
              x1={isLong ? "10%" : "55%"}
              x2="100%"
              y1={`${at * 100}%`}
              y2={`${at * 100}%`}
              className={cn(
                "forced-colors:stroke-[CanvasText]",
                at <= waited ? "stroke-ink-2" : isLong ? "stroke-ink-3" : "stroke-ink-4",
              )}
            />
          ))}
        </svg>
        <Spine lit={waited} />
        {isNow && (
          <span
            className="absolute inset-x-0 -mt-px h-0.5 bg-white forced-colors:bg-[CanvasText]"
            style={{ top: `${waited * 100}%` }}
          />
        )}
      </span>
      <span className="relative text-xs">
        {isNow && height >= LINE && (
          <span
            className="absolute left-0 -translate-y-1/2 font-medium text-ink"
            style={{ top: `min(${now / 16}rem, calc(100% - 0.5rem))` }}
          >
            Now
          </span>
        )}
        {hasRoom && (
          <span
            className="absolute left-0 -translate-y-1/2 text-ink-3"
            style={{ top: `${middle * 100}%` }}
          >
            {waitWords(minutes)}
          </span>
        )}
      </span>
    </div>
  );
}

/** When it goes out, or why it does not. */
function whenWords(standing: StepStanding, channel: SequenceChannel, now: number): string {
  if (standing.state === "held") return "On hold";
  const isCall = channel === "call_task";
  if (standing.state === "never") return isCall ? "Not needed" : "Did not go out";
  if (standing.state === "sent") {
    return `${isCall ? "Called" : "Sent"} ${whenInSentence(standing.at, now)}`;
  }
  return slotLabel(standing.at, now);
}

function Row({
  label,
  rail,
  isLast = false,
  children,
}: {
  label?: string;
  rail: ReactNode;
  isLast?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={ROW}>
      <span className="num pt-px text-right text-xs/5 text-ink-2">{label}</span>
      <span aria-hidden className="relative">
        {rail}
      </span>
      <div className={cn("min-w-0", !isLast && "pb-4")}>{children}</div>
    </div>
  );
}

/**
 * Every step where it falls in time. The ruler between two steps is as long as the wait,
 * so half a year of leaving somebody alone looks like half a year.
 */
export function Timeline({
  sequence,
  steps,
  person,
  headingLevel: Heading,
  editor,
  editedId,
  onEdit,
}: {
  sequence: Sequence;
  /** The steps to draw, which are not the saved ones while somebody changes a wait. */
  steps: readonly SequenceStep[];
  person?: Lead;
  headingLevel: "h3" | "h4";
  editor: ReactNode;
  editedId?: string;
  onEdit: (step: SequenceStep) => void;
}) {
  const now = useNow();
  const { waits } = timelineScale(steps);
  const passage = passageOf({ ...sequence, steps: [...steps] }, person?.sequence, now);
  const startedAt = passage.startedAt ?? now;

  return (
    <ol>
      <li>
        <Row
          label="0"
          rail={
            <>
              <span className="absolute inset-x-0 top-0 bottom-0">
                <Spine lit={passage.startedAt === null ? 0 : 1} />
              </span>
              <Pin state={passage.startedAt === null ? "would" : "sent"} />
            </>
          }
        >
          <p className="text-pretty text-ink-2">
            {!person
              ? "It starts"
              : passage.startedAt === null
                ? `If it started now for ${person.name}`
                : `${person.name} went in ${whenInSentence(passage.startedAt, now)}`}
          </p>
        </Row>
      </li>
      {steps.map((step, i) => {
        const standing = passage.steps[i];
        const Icon = ICONS[step.channel];
        const held =
          "at" in standing && heldBecause(startedAt + step.offsetMin * 60_000, standing.at);
        const isEdited = step.id === editedId;
        return (
          <li key={step.id} data-step={step.id}>
            <Silence
              wait={waits[i]}
              waited={passage.waited[i]}
              isNow={passage.runningStep === i}
            />
            <Row
              label={waits[i].minutes > 0 ? sinceStart(step.offsetMin) : undefined}
              rail={
                <>
                  <Spine lit={standing.state === "sent" ? 1 : 0} />
                  <Pin state={standing.state} />
                </>
              }
            >
              <div className="flex min-h-5 items-start gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5">
                  <Heading className="flex items-center gap-1.5 font-medium">
                    <Icon aria-hidden className="size-4 shrink-0 text-ink-3" strokeWidth={1.75} />
                    {CHANNEL_LABELS[step.channel]}
                    <span className="sr-only">
                      {`, step ${i + 1} of ${steps.length}, after ${waitWords(waits[i].minutes)}`}
                    </span>
                  </Heading>
                  <p className={cn("text-xs text-pretty", standing.state === "next" ? "text-ink" : "text-ink-2")}>
                    {whenWords(standing, step.channel, now)}
                    {held && <span className="text-ink-3">{`, ${held}`}</span>}
                  </p>
                </div>
                {!isEdited && (
                  <IconButton
                    data-present="hide"
                    data-edit-step={step.id}
                    icon={Pencil}
                    label={`Edit step ${i + 1}`}
                    size="sm"
                    onClick={() => onEdit(step)}
                    className="-my-1 pointer-coarse:-my-2.5"
                  />
                )}
              </div>
              <div className="mt-1.5">
                {isEdited ? (
                  editor
                ) : (
                  <StepWords step={step} person={person} isQuiet={standing.state === "never"} />
                )}
              </div>
            </Row>
          </li>
        );
      })}
      <li>
        <Row isLast rail={<Pin state="would" />}>
          <p className="text-ink-2">Nothing after that.</p>
        </Row>
      </li>
    </ol>
  );
}
