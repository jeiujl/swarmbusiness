"use client";

import { type ReactNode, useId } from "react";
import { Button, Card, CardHeader, Input, Segmented, Slider } from "@/components/ui";
import { money } from "@/lib/format";
import type { RoiResult } from "@/lib/roi";
import type { RoiInputs, VerticalConfig } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PRESETS, type PresetId, type RoiField, matchingPreset } from "./roi-fields";
import { TRADE_WORDS, gain, tapeCount } from "./roi-words";
import { useAmount } from "./use-amount";

type Change = (patch: Partial<RoiInputs>) => void;

/** Label, the two handles, and where that leaves the sum. Stacks two by two when narrow. */
function Line({
  label,
  hint,
  htmlFor,
  control,
  input,
  total,
  unit,
}: {
  label: ReactNode;
  hint?: ReactNode;
  htmlFor: string;
  control: ReactNode;
  input: ReactNode;
  total?: string;
  unit?: string;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-x-4 gap-y-1 px-4 py-2.5 @xl:grid-cols-[12rem_minmax(0,1fr)_6.5rem_7.5rem] @2xl:grid-cols-[14rem_minmax(0,1fr)_6.5rem_7.5rem]">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {label}
        </label>
        {hint && <p className="text-xs text-ink-3">{hint}</p>}
      </div>
      <div className="@xl:order-3">{input}</div>
      <div className="min-w-0 @xl:order-2">{control}</div>
      <p className="min-w-0 text-right @xl:order-4">
        {total && (
          <>
            <span className="block truncate text-base font-medium tabular-nums">{total}</span>
            <span className="block text-xs text-ink-3">{unit}</span>
          </>
        )}
      </p>
    </div>
  );
}

function AmountLine({
  field,
  label,
  usual,
  value,
  onChange,
  ...rest
}: {
  field: RoiField;
  label: string;
  hint: string;
  usual: number;
  value: number;
  onChange: Change;
  total?: string;
  unit?: string;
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
    <Line
      label={label}
      htmlFor={id}
      input={<Input id={id} className="text-right tabular-nums" {...input} />}
      control={<Slider {...slider} />}
      {...rest}
    />
  );
}

function PlanLine({
  vertical,
  value,
  setup,
  onChange,
}: {
  vertical: VerticalConfig;
  value: number;
  setup: number;
  onChange: Change;
}) {
  const id = useId();
  const { plans } = vertical.pricing;
  const picked = plans.find((plan) => plan.monthly === value);
  const label = picked ? `${picked.name} plan` : "The plan";
  const { input } = useAmount({
    field: "planMonthly",
    label,
    usual: vertical.roiDefaults.planMonthly,
    value,
    onChange: (planMonthly) => onChange({ planMonthly }),
  });
  return (
    <Line
      label={label}
      hint={setup > 0 ? `Plus ${money(setup)} once to set up` : "No setup fee"}
      htmlFor={id}
      input={<Input id={id} className="text-right tabular-nums" {...input} />}
      control={
        /* Wider than its column on the smallest phones. There is room beside it. */
        <div className="w-max">
          <Segmented
            label="Plan"
            value={picked?.id ?? ""}
            onValueChange={(planId) => {
              const plan = plans.find((item) => item.id === planId);
              if (plan) onChange({ planMonthly: plan.monthly });
            }}
            options={plans.map((plan) => ({
              value: plan.id,
              label: (
                <>
                  <span className="sr-only">{plan.name}, </span>
                  {money(plan.monthly)}
                </>
              ),
            }))}
          />
        </div>
      }
      total={`-${money(value)}`}
      unit="for the plan"
    />
  );
}

/**
 * The arithmetic, one line per step with the running total down the right, like the
 * tape of an adding machine. Every step can be argued with where it stands.
 */
export function Tape({
  vertical,
  inputs,
  roi,
  setup,
  onChange,
  onPreset,
  onReset,
  className,
}: {
  vertical: VerticalConfig;
  inputs: RoiInputs;
  roi: RoiResult;
  setup: number;
  onChange: Change;
  onPreset: (preset: PresetId) => void;
  onReset: () => void;
  className?: string;
}) {
  const words = TRADE_WORDS[vertical.id];
  const { winPlural } = vertical.lexicon;
  const lines: { field: RoiField; label: string; hint: string; total?: string; unit?: string }[] = [
    { field: "monthlyLeads", label: "Leads a month", hint: words.leadsHint },
    {
      field: "missedPct",
      label: "Missed or answered late",
      hint: "Your phone log beats any average",
      total: tapeCount(roi.missed),
      unit: "missed",
    },
    {
      field: "recoveryPct",
      label: "Won back by a fast reply",
      hint: "Beyond your callbacks. A guess",
      total: tapeCount(roi.recovered),
      unit: "back in touch",
    },
    {
      field: "closePct",
      label: `Turn into ${winPlural}`,
      hint: words.closeHint,
      total: tapeCount(roi.wins),
      unit: `more ${winPlural}`,
    },
    {
      field: "avgTicket",
      label: words.ticket,
      hint: words.ticketHint,
      total: gain(roi.revenue),
      unit: "in sales",
    },
    {
      field: "marginPct",
      label: words.margin,
      hint: words.marginHint,
      total: gain(roi.grossProfit),
      unit: words.profit === "gross profit" ? words.profit : "before owner pay",
    },
  ];

  return (
    <Card asChild>
      <section aria-labelledby="roi-tape" className={cn("@container min-w-0", className)}>
        <CardHeader
          title={<span id="roi-tape">The math</span>}
          className="flex-wrap border-b"
          actions={
            <>
              <Segmented
                label="Start from"
                value={matchingPreset(inputs, vertical.roiDefaults)}
                onValueChange={(preset) => preset && onPreset(preset)}
                options={PRESETS}
              />
              <Button size="sm" variant="ghost" onClick={onReset}>
                Reset
              </Button>
            </>
          }
        />
        <div className="divide-y">
          {lines.map((line) => (
            <AmountLine
              key={line.field}
              usual={vertical.roiDefaults[line.field]}
              value={inputs[line.field]}
              onChange={onChange}
              {...line}
            />
          ))}
          <PlanLine
            vertical={vertical}
            value={inputs.planMonthly}
            setup={setup}
            onChange={onChange}
          />
        </div>
        <p className="sticky bottom-(--dock-h) flex items-baseline justify-between gap-4 rounded-b-lg border-t border-line-strong bg-card px-4 py-3">
          <span className="text-sm font-medium">Left over each month</span>
          <span className="truncate text-lg font-semibold tabular-nums">{gain(roi.net)}</span>
        </p>
      </section>
    </Card>
  );
}
