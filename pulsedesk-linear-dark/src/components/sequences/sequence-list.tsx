"use client";

import type { MouseEvent, Ref } from "react";
import { Switch } from "@/components/ui";
import { moneyCompact, number, plural } from "@/lib/format";
import type { Sequence } from "@/lib/types";
import { cn } from "@/lib/utils";
import { turn } from "./enrollment-actions";
import { sequenceHref } from "./use-open-sequence";

/** The last 90 days, in the same four columns on every row so they can be compared. */
const RESULTS: { label: string; value: (stats: Sequence["stats"]) => string | null }[] = [
  { label: "Went in", value: ({ enrolled }) => number(enrolled) },
  { label: "Replied", value: ({ replied }) => number(replied) },
  /* Some sequences are not there to book anything. A dash says so, a zero would accuse. */
  { label: "Booked", value: ({ booked }) => (booked > 0 ? number(booked) : null) },
  { label: "Worth", value: ({ revenue }) => (revenue > 0 ? moneyCompact(revenue) : null) },
];
const COLUMNS = "grid grid-cols-[minmax(0,1fr)_repeat(4,3.375rem)] items-baseline text-right";

function Row({
  sequence,
  isOpen,
  inside,
  onOpen,
}: {
  sequence: Sequence;
  isOpen: boolean;
  inside: number;
  onOpen: (id: string) => void;
}) {
  const { id, name, trigger, active, stats } = sequence;
  const open = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onOpen(id);
  };
  return (
    <li
      data-testid={`sequence-${id}`}
      className={cn("relative px-4 py-3 md:px-5", isOpen ? "bg-selected" : "hover:bg-hover")}
    >
      <div className="flex items-start gap-3">
        <a
          href={sequenceHref(id)}
          onClick={open}
          aria-current={isOpen ? "true" : undefined}
          className="min-w-0 flex-1 font-medium outline-hidden after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-white/75"
        >
          {name}
        </a>
        <Switch
          label={`${name} is on`}
          hideLabel
          checked={active}
          onCheckedChange={(isOn) => turn(sequence, isOn, inside)}
          className="z-1 mt-0.5 pointer-coarse:-mb-2"
        />
      </div>
      <p className="mt-0.5 pr-10 text-pretty text-ink-2">{trigger}</p>
      {stats.enrolled === 0 ? (
        <p className="mt-1.5 text-xs text-ink-3">Not used in the last 90 days</p>
      ) : (
        <dl className={cn(COLUMNS, "mt-1.5 text-xs tabular-nums")}>
          <div className="text-left text-ink-3">
            <dt className="sr-only">In it now</dt>
            <dd>{inside > 0 && `${plural(inside, "person", "people")} in it`}</dd>
          </div>
          {RESULTS.map(({ label, value }) => (
            <div key={label}>
              <dt className="sr-only">{label}</dt>
              <dd>
                {value(stats) ?? (
                  <span className="text-ink-3">
                    <span aria-hidden>–</span>
                    <span className="sr-only">none</span>
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

/** Every sequence with what it did lately, and the switch that stops it. */
export function SequenceList({
  sequences,
  openId,
  insideOf,
  onOpen,
  listRef,
}: {
  sequences: readonly Sequence[];
  openId: string | null;
  /** How many people are in one right now. */
  insideOf: (id: string) => number;
  onOpen: (id: string) => void;
  listRef?: Ref<HTMLUListElement>;
}) {
  return (
    <>
      <div
        aria-hidden
        className={cn(COLUMNS, "border-b px-4 pb-2 text-xs text-ink-3 md:px-5")}
      >
        <span className="text-left">Last 90 days</span>
        {RESULTS.map(({ label }) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul ref={listRef} aria-label="Sequences" className="divide-y border-b">
        {sequences.map((sequence) => (
          <Row
            key={sequence.id}
            sequence={sequence}
            isOpen={sequence.id === openId}
            inside={insideOf(sequence.id)}
            onOpen={onOpen}
          />
        ))}
      </ul>
    </>
  );
}
