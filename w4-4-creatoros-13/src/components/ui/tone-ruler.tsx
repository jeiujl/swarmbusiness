"use client";

import { useId } from "react";
import type { ToneAxis } from "@/lib/engine/types";
import { Button } from "./button";
import { RulerScale } from "./ruler";

/**
 * One tone axis as a tick you can drag along a ruler. A grey tick stays where
 * the transcripts put it, and one button goes back there.
 */
export function ToneRuler({
  axis,
  onChange,
  onReset,
  locked = false,
  settle = false,
}: {
  axis: ToneAxis;
  onChange: (value: number) => void;
  /** Forgets the creator's own setting, so the measured value counts again. */
  onReset: () => void;
  /** Shows the value but can't be moved. Say why somewhere near the rulers. */
  locked?: boolean;
  /** Slides the measured tick in from zero. For the moment a voice is locked. */
  settle?: boolean;
}) {
  const id = useId();
  const nearer = axis.value >= 50 ? axis.high : axis.low;
  return (
    <div>
      {/* As tall as the button that may appear in it, so dragging never moves the page. */}
      <div className="flex min-h-9 items-center justify-between gap-4 pointer-coarse:min-h-11">
        <label htmlFor={id} className="font-medium">
          {axis.label}
        </label>
        <span className="flex items-center gap-4">
          {axis.overridden && !locked && (
            <Button look="quiet" size="sm" onClick={onReset}>
              Back to measured, {axis.measured}
            </Button>
          )}
          <span aria-hidden className="figures text-sm">
            {axis.value}
          </span>
        </span>
      </div>
      <div className="relative h-11">
        <div className="absolute inset-x-0 top-4 h-3">
          <RulerScale />
          <span
            aria-hidden
            className={`absolute -top-1 h-4 w-[3px] -translate-x-1/2 bg-graphite ${settle ? "ruler-settle" : ""}`}
            style={{ left: `${axis.measured}%` }}
          />
        </div>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          value={axis.value}
          onChange={(event) => onChange(Number(event.target.value))}
          disabled={locked}
          aria-valuetext={`${axis.value} out of 100, closer to ${nearer.toLowerCase()}`}
          aria-describedby={`${id}-evidence`}
          className="tick-range absolute inset-0"
        />
      </div>
      <div aria-hidden className="-mt-1 flex justify-between gap-4 text-xs text-graphite">
        <span>{axis.low}</span>
        <span>{axis.high}</span>
      </div>
      <p id={`${id}-evidence`} className="mt-2.5 text-sm text-graphite">
        {axis.evidence}
      </p>
    </div>
  );
}
