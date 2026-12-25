"use client";

import {
  useId,
  useState,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";

const labelStyle = "block text-sm leading-snug text-ink-2";
const hintStyle = "mt-2 text-sm leading-snug text-ink-3";
const errorStyle = "mt-2 border-l-2 border-ink pl-3 text-sm leading-snug text-ink";
/* 16px minimum so iOS does not zoom the page when a field is focused. */
const controlStyle =
  "w-full border-0 border-b border-ink-3 bg-transparent text-base text-ink placeholder:text-ink-3 " +
  "transition-colors duration-150 hover:border-ink focus:border-ink aria-invalid:border-ink";

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  hint?: string;
  error?: string | null;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({ label, hint, error, className, ref, ...rest }: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={className}>
      <label htmlFor={id} className={labelStyle}>
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        className={cx(controlStyle, "h-12")}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...rest}
      />
      {error ? (
        <p id={noteId} className={errorStyle}>
          {error}
        </p>
      ) : hint ? (
        <p id={noteId} className={hintStyle}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> {
  label: string;
  hint?: string;
  error?: string | null;
  /** Hides the label visually when a heading right above already names the field. */
  labelHidden?: boolean;
  controlClassName?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

export function TextArea({
  label,
  hint,
  error,
  labelHidden,
  className,
  controlClassName,
  ref,
  ...rest
}: TextAreaProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={className}>
      <label htmlFor={id} className={labelHidden ? "sr-only" : labelStyle}>
        {label}
      </label>
      <textarea
        ref={ref}
        id={id}
        className={cx(controlStyle, "block min-h-32 resize-y py-3 leading-relaxed", controlClassName)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
        {...rest}
      />
      {error ? (
        <p id={noteId} className={errorStyle}>
          {error}
        </p>
      ) : hint ? (
        <p id={noteId} className={hintStyle}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Slider step. Typed values can fall between steps. */
  step?: number;
  onChange: (value: number) => void;
  /** Printed before and after the figure: "$", "min". */
  prefix?: string;
  suffix?: string;
  hint?: ReactNode;
  className?: string;
}

/** One figure, two ways to set it: drag the slider or type the number. */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  prefix,
  suffix,
  hint,
  className,
}: NumberFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);

  const parse = (text: string): number | null => {
    const cleaned = text.replace(/[^\d.]/g, "");
    if (cleaned === "") return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  };
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const position = ((clamp(value) - min) / (max - min)) * 100;

  const commit = () => {
    if (draft === null) return;
    const parsed = parse(draft);
    if (parsed !== null) onChange(clamp(parsed));
    setDraft(null);
  };

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-6">
        <label htmlFor={id} className={labelStyle}>
          {label}
        </label>
        <span className="figures flex shrink-0 items-baseline gap-[0.35ch] text-xl text-ink">
          {prefix ? <span aria-hidden>{prefix}</span> : null}
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            className="h-11 border-0 border-b border-ink-3 bg-transparent p-0 text-right transition-colors duration-150 hover:border-ink focus:border-ink"
            style={{ width: `${Math.max(formatNumber(max).length, 3) + 0.5}ch` }}
            value={draft ?? formatNumber(value)}
            onChange={(event) => {
              const text = event.target.value;
              setDraft(text);
              const parsed = parse(text);
              if (parsed !== null && parsed >= min && parsed <= max) onChange(parsed);
            }}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === "Enter") commit();
            }}
          />
          {suffix ? <span className="text-ink-3">{suffix}</span> : null}
        </span>
      </div>
      <input
        type="range"
        className="range"
        aria-label={`${label}, slider`}
        aria-valuetext={`${prefix ?? ""}${formatNumber(value)}${suffix ? ` ${suffix}` : ""}`}
        min={min}
        max={max}
        step={step}
        value={clamp(value)}
        style={{ "--fill": `${position}%` } as CSSProperties}
        onChange={(event) => {
          setDraft(null);
          onChange(Number(event.target.value));
        }}
      />
      {hint ? <p className="text-sm leading-snug text-ink-3">{hint}</p> : null}
    </div>
  );
}

interface ChoiceProps<T extends string> {
  legend: string;
  legendHidden?: boolean;
  options: ReadonlyArray<{ value: T; label: string; note?: string }>;
  value: T | null;
  onChange: (value: T) => void;
  className?: string;
  /** Classes for the row that holds the options. Defaults to a wrapping row. */
  rowClassName?: string;
}

/** Pick one of a few. Real radio buttons; the chosen one is underlined in white. */
export function Choice<T extends string>({
  legend,
  legendHidden,
  options,
  value,
  onChange,
  className,
  rowClassName = "flex flex-wrap gap-x-7",
}: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className={cx("min-w-0", className)}>
      <legend className={legendHidden ? "sr-only" : labelStyle}>{legend}</legend>
      <div className={rowClassName}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cx(
              "relative flex min-h-12 cursor-pointer flex-col justify-center border-b py-2 transition-colors duration-150",
              "has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ink",
              option.value === value
                ? "border-ink text-ink"
                : "border-transparent text-ink-3 hover:text-ink",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            />
            <span className="text-base font-medium">{option.label}</span>
            {option.note ? <span className="text-sm leading-snug">{option.note}</span> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface CheckProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "type" | "onChange"> {
  label: string;
  note?: ReactNode;
  /** A figure at the end of the row, such as a count. */
  aside?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** On or off. The box fills white when it is on. */
export function Check({
  label,
  note,
  aside,
  checked,
  onChange,
  className,
  ...rest
}: CheckProps) {
  const id = useId();
  return (
    <div className={cx("relative flex min-h-11 items-start gap-3.5 py-2.5", className)}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={note ? `${id}-note` : undefined}
        className="check mt-0.5 shrink-0"
        {...rest}
      />
      <span className="min-w-0 flex-1">
        {/* The label's hit area covers the whole row. */}
        <label htmlFor={id} className="block text-base leading-snug text-ink after:absolute after:inset-0">
          {label}
        </label>
        {note ? (
          <span id={`${id}-note`} className="mt-0.5 block text-sm leading-snug text-ink-3">
            {note}
          </span>
        ) : null}
      </span>
      {aside ? (
        <span className="figures text-sm leading-[1.375rem] text-ink-3">{aside}</span>
      ) : null}
    </div>
  );
}
