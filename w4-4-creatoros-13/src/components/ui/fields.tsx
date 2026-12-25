"use client";

import { useId, useState, type ReactNode } from "react";
import { clamp, countChars } from "@/lib/engine/text";
import { Icon } from "./icons";

/** The box every field shares. Inputs are 16px on phones, or Safari zooms the page. */
const BOX =
  "w-full rounded-md border border-edge bg-sheet text-soot placeholder:text-graphite max-sm:text-[1rem] hover:border-soot disabled:border-rule disabled:bg-well disabled:text-graphite";

interface FieldProps {
  label: string;
  /** A short sentence of help under the label. */
  hint?: ReactNode;
  /** What is wrong and what to do about it. Shown in place of the hint. */
  error?: string;
  /** Keeps the label for screen readers when the design already says it. */
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  hideLabel,
  aside,
  className = "",
  children,
}: Omit<FieldProps, "disabled"> & { id: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className={className}>
      <div className={hideLabel ? "sr-only" : "mb-1.5 flex items-baseline justify-between gap-4"}>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {(error || hint) && (
        <p id={`${id}-help`} className={`mt-1.5 text-sm ${error ? "font-medium text-ink" : "text-graphite"}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

function describedBy(id: string, { hint, error }: Pick<FieldProps, "hint" | "error">) {
  return { "aria-describedby": hint || error ? `${id}-help` : undefined, "aria-invalid": error ? true : undefined };
}

function Count({ used, limit }: { used: number; limit: number }) {
  const over = used - limit;
  return (
    <span className={`shrink-0 text-xs tabular-nums ${over > 0 ? "font-medium text-ink" : "text-graphite"}`}>
      {over > 0 ? `${over} over ${limit}` : `${used} of ${limit}`}
    </span>
  );
}

/** One line of text. `onChange` gets the text itself. */
export function TextField({
  value,
  onChange,
  placeholder,
  prefix,
  limit,
  autoComplete = "off",
  type = "text",
  id: givenId,
  ...field
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  /** Only needed when something else on the page points at this field. */
  id?: string;
  placeholder?: string;
  /** Something fixed in front of the text, like "@". */
  prefix?: string;
  /** Shows how much of a limit is used. Going over is allowed and shown. */
  limit?: number;
  autoComplete?: string;
  /** `date` gives and takes "YYYY-MM-DD". */
  type?: "text" | "date";
}) {
  const ownId = useId();
  const id = givenId ?? ownId;
  return (
    <FieldFrame id={id} {...field} aside={limit && <Count used={countChars(value)} limit={limit} />}>
      <div className="relative">
        {prefix && (
          <span aria-hidden className="absolute inset-y-0 left-3 flex items-center text-graphite">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={field.disabled}
          className={`${BOX} h-11 px-3 ${prefix ? "pl-7" : ""}`}
          {...describedBy(id, field)}
        />
      </div>
    </FieldFrame>
  );
}

/**
 * Text of any length. It grows with what is in it, up to `maxRows`, and then
 * scrolls. The hidden copy underneath does the growing, so it is the right
 * height before any script runs.
 */
export function TextArea({
  value,
  onChange,
  placeholder,
  minRows = 3,
  maxRows = 18,
  limit,
  size = "base",
  onKeyDown,
  autoFocus,
  ...field
}: FieldProps & {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minRows?: number;
  maxRows?: number;
  limit?: number;
  /** `lg` for the creator's own words, the size they are shown at everywhere else. */
  size?: "base" | "lg";
  onKeyDown?: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  const shape = `col-start-1 row-start-1 px-3 py-2.5 whitespace-pre-wrap [overflow-wrap:anywhere] ${size === "lg" ? "text-lg" : "text-base max-sm:text-[1rem]"}`;
  const heights = { minHeight: `calc(${minRows}lh + 1.375rem)`, maxHeight: `calc(${maxRows}lh + 1.375rem)` };
  return (
    <FieldFrame id={id} {...field} aside={limit && <Count used={countChars(value)} limit={limit} />}>
      <div className="grid">
        <div aria-hidden className={`invisible overflow-hidden border border-transparent ${shape}`} style={heights}>
          {value}{" "}
        </div>
        <textarea
          id={id}
          value={value}
          rows={minRows}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          autoFocus={autoFocus}
          placeholder={placeholder}
          disabled={field.disabled}
          className={`${BOX} block h-full min-h-0 resize-none overflow-y-auto ${shape}`}
          {...describedBy(id, field)}
        />
      </div>
    </FieldFrame>
  );
}

/** A choice between a few things, all visible. It is a radio group, so arrow keys work. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  hint,
  hideLabel,
  disabled,
  className = "",
}: Omit<FieldProps, "error"> & {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <fieldset className={`min-w-0 ${className}`} disabled={disabled} aria-describedby={hint ? `${id}-help` : undefined}>
      <legend className={hideLabel ? "sr-only" : "mb-1.5 text-sm font-medium"}>{label}</legend>
      <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-md border border-edge bg-sheet p-[3px]">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-8 cursor-pointer items-center rounded-[4px] px-3 text-sm font-medium text-graphite transition-colors hover:text-soot has-checked:bg-wash has-checked:text-ink-deep has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ink has-disabled:cursor-default pointer-coarse:min-h-11"
          >
            <input
              type="radio"
              name={id}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-[inherit] appearance-none outline-none"
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint && (
        <p id={`${id}-help`} className="mt-1.5 text-sm text-graphite">
          {hint}
        </p>
      )}
    </fieldset>
  );
}

/** A small whole number with a minus and a plus. */
export function NumberStepper({
  value,
  onChange,
  min,
  max,
  unit,
  ...field
}: FieldProps & {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** What is being counted, in the plural: "slides". */
  unit?: string;
}) {
  const id = useId();
  // What is typed may be half finished ("1" on the way to "12"), so it waits here.
  const [typed, setTyped] = useState<string | null>(null);

  function type(text: string) {
    setTyped(text);
    const number = Number(text);
    if (text !== "" && Number.isInteger(number) && number >= min && number <= max) onChange(number);
  }

  function finish() {
    if (typed !== null && typed !== "" && Number.isFinite(Number(typed))) {
      onChange(clamp(Math.round(Number(typed)), min, max));
    }
    setTyped(null);
  }

  function step(by: number) {
    setTyped(null);
    onChange(clamp(value + by, min, max));
  }

  const side =
    "grid w-10 place-items-center text-soot transition-colors hover:bg-well disabled:text-edge disabled:hover:bg-transparent pointer-coarse:w-11";
  return (
    <FieldFrame id={id} {...field}>
      <div className="flex items-center gap-2.5">
        <div className="inline-flex h-11 overflow-hidden rounded-md border border-edge bg-sheet has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink">
          <button
            type="button"
            aria-label={`One less: ${field.label.toLowerCase()}`}
            disabled={field.disabled || value <= min}
            onClick={() => step(-1)}
            className={`${side} rounded-l-[5px] focus-visible:-outline-offset-2`}
          >
            <Icon name="minus" />
          </button>
          <input
            id={id}
            type="text"
            inputMode="numeric"
            role="spinbutton"
            aria-valuenow={value}
            aria-valuemin={min}
            aria-valuemax={max}
            value={typed ?? String(value)}
            onChange={(event) => type(event.target.value.replace(/\D/g, ""))}
            onBlur={finish}
            onKeyDown={(event) => {
              if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                event.preventDefault();
                step(event.key === "ArrowUp" ? 1 : -1);
              } else if (event.key === "Enter") {
                finish();
              }
            }}
            disabled={field.disabled}
            className="w-11 border-x border-rule text-center tabular-nums outline-none max-sm:text-[1rem]"
            {...describedBy(id, field)}
          />
          <button
            type="button"
            aria-label={`One more: ${field.label.toLowerCase()}`}
            disabled={field.disabled || value >= max}
            onClick={() => step(1)}
            className={`${side} rounded-r-[5px] focus-visible:-outline-offset-2`}
          >
            <Icon name="plus" />
          </button>
        </div>
        {unit && <span className="text-graphite">{unit}</span>}
      </div>
    </FieldFrame>
  );
}

/** The browser's own select, for lists too long to lay out as a Choice. */
export function Select<T extends string>({
  options,
  value,
  onChange,
  ...field
}: FieldProps & {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <FieldFrame id={id} {...field}>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value as T)}
          disabled={field.disabled}
          className={`${BOX} h-11 cursor-pointer appearance-none truncate pr-10 pl-3`}
          {...describedBy(id, field)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron" className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-graphite" />
      </div>
    </FieldFrame>
  );
}
