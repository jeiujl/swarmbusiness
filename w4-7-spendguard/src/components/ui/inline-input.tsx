"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatDollars } from "@/lib/money";
import type { Cents } from "@/lib/types";
import { parseMoney, parseWhole } from "./number-text";
import type { SelectOption } from "./select";
import { useNumberEntry } from "./use-number-entry";

/**
 * A blank to fill in, in the middle of a sentence: a raised ground with a ruled line under it, like a paper form.
 * It is a <label>, so on a phone the touch area can reach past the line of text without moving the words apart.
 */
function Blank({ children, disabled, className }: { children: ReactNode; disabled?: boolean; className?: string }) {
  return (
    <label
      className={cn(
        "relative inline-flex h-6 items-center rounded-t-md border-b align-baseline font-medium transition-colors duration-150",
        "before:absolute before:-inset-y-1 before:inset-x-0 max-lg:before:-inset-y-2.5",
        disabled
          ? "border-transparent bg-sheet-2 text-ink-3"
          : "border-control bg-sheet-2 text-ink hover:border-ink hover:bg-sheet-3",
        "has-[:focus-visible]:border-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink",
        className,
      )}
    >
      {children}
    </label>
  );
}

/** Each figure is one `ch` wide in Plex Mono, so the blank is exactly as long as what is in it. */
function widthOf(text: string) {
  return { width: `${Math.max(1, text.length)}ch` };
}

const ENTRY = "figure relative box-content h-full bg-transparent text-center outline-none disabled:cursor-not-allowed";

interface InlineEntryProps {
  /** What this number controls, for screen readers: "Send to review above". The sentence is not enough on its own. */
  label: string;
  disabled?: boolean;
}

export interface InlineNumberProps extends InlineEntryProps {
  value: number;
  /** Called on Enter, on leaving the blank and on each arrow key, always with a value inside the range. */
  onCommit: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  /** A unit that touches the number: "%". Words such as "days" belong in the sentence. */
  unit?: string;
}

/** A whole number inside a sentence: "Flag the same item bought again within [14] days". */
export function InlineNumber({ value, onCommit, min, max, step = 1, unit, label, disabled }: InlineNumberProps) {
  const { text, inputProps } = useNumberEntry({ value, onCommit, min, max, step, parse: parseWhole, format: String });
  return (
    <Blank disabled={disabled} className="px-1.5">
      <input
        {...inputProps}
        inputMode="numeric"
        aria-label={label}
        disabled={disabled}
        className={ENTRY}
        style={widthOf(text)}
      />
      {unit ? <span className="figure relative">{unit}</span> : null}
    </Blank>
  );
}

export interface InlineMoneyProps extends InlineEntryProps {
  valueCents: Cents;
  /** Called on Enter, on leaving the blank and on each arrow key, always with an amount inside the range. */
  onCommit: (cents: Cents) => void;
  minCents: Cents;
  maxCents: Cents;
  /** What an arrow key adds. $100 unless you say otherwise. */
  stepCents?: Cents;
}

/** An amount inside a sentence: "Send purchases above [$5,000] to review". */
export function InlineMoney({
  valueCents,
  onCommit,
  minCents,
  maxCents,
  stepCents = 100_00,
  label,
  disabled,
}: InlineMoneyProps) {
  const { text, inputProps } = useNumberEntry({
    value: valueCents,
    onCommit,
    min: minCents,
    max: maxCents,
    step: stepCents,
    parse: parseMoney,
    format: formatDollars,
  });
  return (
    <Blank disabled={disabled} className="px-1.5">
      <input
        {...inputProps}
        inputMode="decimal"
        aria-label={label}
        disabled={disabled}
        className={ENTRY}
        style={widthOf(text)}
      />
    </Blank>
  );
}

export interface InlineSelectOption<T extends string> extends SelectOption<T> {
  /** Colors the choice when it is a decision: "review" in amber, "deny" in red. */
  tone?: "review" | "deny";
}

export interface InlineSelectProps<T extends string> extends InlineEntryProps {
  options: readonly InlineSelectOption<T>[];
  value: T;
  onValueChange: (value: T) => void;
}

/** A choice inside a sentence: "[Send it to review]". The browser's own select lies over the words. */
export function InlineSelect<T extends string>({ options, value, onValueChange, label, disabled }: InlineSelectProps<T>) {
  const chosen = options.find((option) => option.value === value);
  const tone = disabled ? undefined : chosen?.tone;
  return (
    <Blank disabled={disabled} className="gap-1 pr-1 pl-1.5">
      <span aria-hidden className={cn(tone === "review" && "text-review-ink", tone === "deny" && "text-deny-ink")}>
        {chosen?.label}
      </span>
      <ChevronDown size={14} strokeWidth={2} aria-hidden className="text-ink-2" />
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(event) => onValueChange(event.target.value as T)}
        className="absolute inset-0 w-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled} className="bg-sheet text-ink">
            {option.label}
          </option>
        ))}
      </select>
    </Blank>
  );
}
