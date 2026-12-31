"use client";

import clsx from "clsx";
import { ExternalLink } from "lucide-react";
import { NumberInput } from "@/components/ui";
import type { FieldId } from "@/lib/roi";
import { FIELDS } from "@/lib/roi-fields";
import { SOURCE_LABEL, type Source } from "@/lib/roi-sources";

/** So that a number in the working can take the reader to where it is set. */
export const fieldDomId = (id: FieldId) => `roi-${id}`;

const TRACK = clsx(
  "h-5 w-full cursor-pointer appearance-none rounded-tag bg-transparent touch:h-10",
  "[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[image:var(--filled)]",
  "[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[image:var(--filled)]",
  "[&::-webkit-slider-thumb]:-mt-1.5 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-paper [&::-webkit-slider-thumb]:bg-ink [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_var(--color-ink)]",
  "[&::-moz-range-thumb]:size-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-paper [&::-moz-range-thumb]:bg-ink [&::-moz-range-thumb]:shadow-[0_0_0_1px_var(--color-ink)]",
);

/** One input twice over: a slider to feel it out, a field to say it exactly. */
export function SliderField({
  id,
  value,
  source,
  hint,
  edited,
  onChange,
  onReset,
}: {
  id: FieldId;
  value: number;
  /** Where our number came from. Shown until the reader enters their own. */
  source: Source;
  /** What the number comes to, worked out as it changes. */
  hint?: string;
  edited: boolean;
  onChange: (value: number) => void;
  onReset: () => void;
}) {
  const { label, before, after, min, max, slider, step, decimals } = FIELDS[id];
  const domId = fieldDomId(id);
  const [low, high] = slider;
  const filled = Math.max(0, Math.min(100, ((value - low) / (high - low)) * 100));

  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={domId} className="min-w-0 text-small font-medium">
          {label}
        </label>
        <span className="w-24 shrink-0">
          <NumberInput
            id={domId}
            role="spinbutton"
            aria-valuenow={value}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-describedby={`${hint ? `${domId}-hint ` : ""}${domId}-note`}
            value={value}
            // Emptied on the way to another number: the last one stands until then.
            onChange={(next) => next != null && onChange(next)}
            {...{ min, max, step, decimals, before, after }}
            style={{ textAlign: "right" }}
          />
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={low}
        max={high}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={clsx(TRACK, "mt-1")}
        style={{
          ["--filled" as string]: `linear-gradient(to right, var(--color-ink) ${filled}%, var(--color-line-2) ${filled}%)`,
        }}
      />
      {hint ? (
        <p id={`${domId}-hint`} className="text-micro text-ink-2">
          {hint}
        </p>
      ) : null}
      <p id={`${domId}-note`} className="text-micro text-pretty text-ink-3">
        {edited ? (
          <>
            <span className="font-medium text-ink-2">Yours.</span>{" "}
            <button
              type="button"
              onClick={onReset}
              className="rounded-tag font-medium text-carbon hover:underline touch:min-h-10"
            >
              Use ours again
            </button>
          </>
        ) : (
          <>
            <span className="font-medium text-ink-2">{SOURCE_LABEL[source.kind]}.</span> {source.note}
            {source.cite ? (
              <>
                {" "}
                <a
                  href={source.cite.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-carbon hover:underline"
                >
                  {source.cite.short}
                  <ExternalLink aria-label="opens in a new tab" className="ml-1 inline size-3" />
                </a>
              </>
            ) : null}
          </>
        )}
      </p>
    </div>
  );
}
