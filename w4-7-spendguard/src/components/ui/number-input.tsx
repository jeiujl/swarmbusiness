"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { formatDollars } from "@/lib/money";
import type { Cents } from "@/lib/types";
import { CONTROL_BOX, CONTROL_TEXT, useFieldControl } from "./field";
import { parseMoney, parseWhole } from "./number-text";
import { useNumberEntry } from "./use-number-entry";

/** Focus, blur and keys belong to the entry itself: listen to `onCommit` instead. */
type BoxProps = Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "onFocus" | "onBlur" | "onKeyDown" | "min" | "max" | "step" | "type" | "size"
>;

export interface NumberInputProps extends BoxProps {
  /** Null shows an empty field. */
  value: number | null;
  /** Called on Enter, on leaving the field and on arrow keys, always with a value inside the range. */
  onCommit: (value: number) => void;
  /** Allows an empty field, and is called when it becomes one. */
  onClear?: () => void;
  min?: number;
  max?: number;
  step?: number;
  /** Shown inside the box after the number: "days", "%". */
  unit?: string;
}

/** A whole number in a form. Arrow keys step it, and typing past the range stops at the end of it. */
export function NumberInput({
  value,
  onCommit,
  onClear,
  min = 0,
  max = 1_000_000,
  step = 1,
  unit,
  className,
  ...rest
}: NumberInputProps) {
  const { inputProps } = useNumberEntry({ value, onCommit, onClear, min, max, step, parse: parseWhole, format: String });
  const field = useFieldControl(rest);
  return (
    <span className={cn("relative block", className)}>
      <input
        inputMode="numeric"
        {...rest}
        {...inputProps}
        {...field}
        className={cn(CONTROL_BOX, CONTROL_TEXT.md, "figure h-9 pl-2.5 max-lg:h-11", unit ? "pr-14" : "pr-2.5")}
      />
      {unit ? (
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-sm text-ink-2">
          {unit}
        </span>
      ) : null}
    </span>
  );
}

export interface MoneyInputProps extends BoxProps {
  /** In cents, like every amount. Null shows an empty field. */
  valueCents: Cents | null;
  /** Called on Enter, on leaving the field and on arrow keys, always with an amount inside the range. */
  onCommit: (cents: Cents) => void;
  /** Allows an empty field, and is called when it becomes one. */
  onClear?: () => void;
  minCents?: Cents;
  maxCents?: Cents;
  /** What an arrow key adds. $100 unless you say otherwise. */
  stepCents?: Cents;
}

/** An amount in US dollars in a form. Reads "$4,800", "4800.50" and "4.8k". */
export function MoneyInput({
  valueCents,
  onCommit,
  onClear,
  minCents = 0,
  maxCents = 1_000_000_00,
  stepCents = 100_00,
  className,
  ...rest
}: MoneyInputProps) {
  const { inputProps } = useNumberEntry({
    value: valueCents,
    onCommit,
    onClear,
    min: minCents,
    max: maxCents,
    step: stepCents,
    parse: parseMoney,
    format: formatDollars,
  });
  const field = useFieldControl(rest);
  return (
    <input
      inputMode="decimal"
      {...rest}
      {...inputProps}
      {...field}
      className={cn(CONTROL_BOX, CONTROL_TEXT.md, "figure h-9 px-2.5 max-lg:h-11", className)}
    />
  );
}
