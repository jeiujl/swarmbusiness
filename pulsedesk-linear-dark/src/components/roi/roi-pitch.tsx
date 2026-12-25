"use client";

import { useId } from "react";
import { Input, Slider } from "@/components/ui";
import type { RoiResult } from "@/lib/roi";
import { useBusiness } from "@/lib/store";
import type { RoiInputs, VerticalConfig } from "@/lib/types";
import { DISCLAIMER, NetFigure } from "./answer";
import type { RoiField } from "./roi-fields";
import { TRADE_WORDS, type Trade, answerSentence, breakEvenText } from "./roi-words";
import { useAmount } from "./use-amount";

function BigAmount({
  field,
  label,
  usual,
  value,
  onChange,
}: {
  field: RoiField;
  label: string;
  usual: number;
  value: number;
  onChange: (patch: Partial<RoiInputs>) => void;
}) {
  const id = useId();
  const { slider, input } = useAmount({
    field,
    label,
    usual,
    value,
    onChange: (next) => onChange({ [field]: next }),
  });
  return (
    <div className="py-[clamp(0.75rem,2.4dvh,1.25rem)] first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-6">
        <label htmlFor={id} className="text-lg text-ink-2">
          {label}
        </label>
        <Input
          id={id}
          className="-mr-2 h-auto w-44 border-transparent bg-transparent px-2 py-0.5 text-right text-3xl font-semibold not-disabled:hover:border-line-strong pointer-coarse:text-3xl"
          {...input}
        />
      </div>
      <Slider className="mt-2" {...slider} />
    </div>
  );
}

/** The money beat of the pitch: three numbers the owner knows, and what they come to. */
export function RoiPitch({
  vertical,
  inputs,
  roi,
  trade,
  onChange,
}: {
  vertical: VerticalConfig;
  inputs: RoiInputs;
  roi: RoiResult;
  trade: Trade;
  onChange: (patch: Partial<RoiInputs>) => void;
}) {
  const business = useBusiness();
  const words = TRADE_WORDS[vertical.id];
  const breakEven = breakEvenText(roi, trade);
  const shared = { onChange };
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-var(--dock-h))] w-full max-w-6xl flex-col justify-center px-8 py-[clamp(1rem,3dvh,2rem)]">
      <h1 className="text-lg text-ink-2">What missed leads are worth to {business.name}</h1>
      <div className="mt-[clamp(1.25rem,4dvh,2.5rem)] grid items-center gap-x-16 gap-y-10 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="divide-y">
          <BigAmount
            field="monthlyLeads"
            label="Leads a month"
            usual={vertical.roiDefaults.monthlyLeads}
            value={inputs.monthlyLeads}
            {...shared}
          />
          <BigAmount
            field="missedPct"
            label="Missed or answered late"
            usual={vertical.roiDefaults.missedPct}
            value={inputs.missedPct}
            {...shared}
          />
          <BigAmount
            field="avgTicket"
            label={words.ticket}
            usual={vertical.roiDefaults.avgTicket}
            value={inputs.avgTicket}
            {...shared}
          />
        </div>
        <div>
          <NetFigure net={roi.net} className="text-[clamp(3.5rem,9vw,7rem)] leading-none" />
          <p className="mt-3 text-xl text-ink-2">
            a month after the plan{words.pace && `, ${words.pace.note}`}
          </p>
          <p aria-live="polite" className="mt-6 max-w-[34ch] text-xl font-medium text-pretty">
            {answerSentence(roi, trade)}
          </p>
          {breakEven && (
            <p className="mt-2 text-lg text-ink-2 first-letter:uppercase">
              {breakEven} would cover the plan.
            </p>
          )}
        </div>
      </div>
      <p className="mt-[clamp(1.25rem,4dvh,2.5rem)] border-t pt-[clamp(0.75rem,2dvh,1rem)] text-sm text-pretty text-ink-3">
        {DISCLAIMER} It assumes we win back {inputs.recoveryPct}% of the missed ones, you close{" "}
        {inputs.closePct}% of those, and {inputs.marginPct}% is left after costs.
      </p>
    </div>
  );
}
