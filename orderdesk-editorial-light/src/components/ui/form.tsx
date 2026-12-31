"use client";

import clsx from "clsx";
import { Check, ChevronDown, Minus, Search, TriangleAlert, X } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";

const CONTROL = clsx(
  "h-9 w-full rounded-control border border-edge bg-paper px-3 text-body text-ink transition-colors touch:h-10",
  "hover:border-ink-3 disabled:border-line-2 disabled:bg-desk disabled:text-ink-3",
  "aria-invalid:border-stop",
);

/** What a control needs so that its hint and error are read out with it. */
export interface FieldAria {
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/** A visible label tied to one control. Spread the second argument on the control to tie its error to it. */
export function Field({
  label,
  aside,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  /** At the end of the label's row, where it moves nothing when it comes: a way back to what was there. */
  aside?: ReactNode;
  hint?: ReactNode;
  /** What is wrong and what to do. Replaces the hint. */
  error?: ReactNode;
  children: (id: string, aria: FieldAria) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const about = `${id}-about`;
  return (
    <div className={clsx("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="shrink-0 text-small font-medium text-ink">
          {label}
        </label>
        {aside}
      </div>
      {children(id, {
        "aria-describedby": error || hint ? about : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <Problem id={about}>{error}</Problem>
      ) : hint ? (
        <p id={about} className="text-small text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const Problem = ({ children, ...props }: ComponentProps<"p">) => (
  <p {...props} className="flex items-start gap-1.5 text-small text-stop">
    <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
    {children}
  </p>
);

interface Adornments {
  /** Inside the field, before the text: "$". */
  before?: ReactNode;
  /** Inside the field, after the text: "%", "per box". */
  after?: ReactNode;
}

function Adorned({
  before,
  after,
  className,
  children,
}: Adornments & { className?: string; children: (padding: string) => ReactNode }) {
  const mark = "pointer-events-none absolute text-body whitespace-nowrap text-ink-3";
  return (
    <span className={clsx("relative flex w-full items-center", className)}>
      {before ? <span className={clsx(mark, "left-3")}>{before}</span> : null}
      {children(clsx(before && "pl-6.5", after && "pr-10"))}
      {after ? <span className={clsx(mark, "right-3")}>{after}</span> : null}
    </span>
  );
}

export function TextInput({
  className,
  before,
  after,
  ...props
}: ComponentProps<"input"> & Adornments) {
  if (!before && !after) return <input className={clsx(CONTROL, className)} {...props} />;
  return (
    <Adorned before={before} after={after} className={className}>
      {(padding) => <input className={clsx(CONTROL, padding)} {...props} />}
    </Adorned>
  );
}

/** "1,250.50", "$14", " 12 " as numbers. Null when it is not one. */
function parseNumber(text: string): number | null {
  const bare = text.replace(/[\s,$%]/g, "");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(bare) ? Number(bare) : null;
}

const digitsOf = (step: number): number => String(step).split(".")[1]?.length ?? 0;

const roundTo = (value: number, digits: number): number => Math.round((value + 1e-9) * 10 ** digits) / 10 ** digits;

/** 18.4 as "18.40", and 1.565 as it is where that many digits are allowed. */
function tidy(value: number, least: number, most: number): string {
  const own = String(roundTo(value, most)).split(".")[1]?.length ?? 0;
  return value.toFixed(Math.min(most, Math.max(least, own)));
}

/**
 * A number someone types. Reports every change that reads as a number within the
 * limits, and null when the field is empty, so what depends on it stays live.
 * What is typed beyond the last digit that counts is rounded: at once in what is
 * reported, and in the field when it is left. Up and Down change it by one step.
 */
export function NumberInput({
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  decimals = 0,
  maxDecimals = Math.max(decimals, digitsOf(step)),
  className,
  before,
  after,
  keepWrong = false,
  onBlur,
  onKeyDown,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "min" | "max" | "step" | "type"> &
  Adornments & {
    value: number | null;
    onChange: (value: number | null) => void;
    min?: number;
    max?: number;
    step?: number;
    /** Digits after the point when the field is at rest. */
    decimals?: number;
    /** Digits that count. The ones beyond decimals only show when they are there. */
    maxDecimals?: number;
    /**
     * What is not a number within the limits counts as null, and stays, marked, when
     * the field is left. Otherwise the last good one stands, and comes back.
     */
    keepWrong?: boolean;
  }) {
  // While someone types, their own text stands; otherwise the value is shown tidied up.
  const [draft, setDraft] = useState<string | null>(null);
  const atRest = value == null ? "" : tidy(value, decimals, maxDecimals);
  const typed = draft == null ? null : parseNumber(draft);
  const invalid = draft != null && draft.trim() !== "" && (typed == null || typed < min || typed > max);

  const commit = (text: string) => {
    setDraft(text);
    if (text.trim() === "") return onChange(null);
    const next = parseNumber(text);
    if (next != null && next >= min && next <= max) onChange(Math.min(max, Math.max(min, roundTo(next, maxDecimals))));
    else if (keepWrong) onChange(null);
  };

  return (
    <TextInput
      role="spinbutton"
      aria-valuenow={value ?? undefined}
      aria-valuemin={Number.isFinite(min) ? min : undefined}
      aria-valuemax={Number.isFinite(max) ? max : undefined}
      inputMode={maxDecimals > 0 ? "decimal" : "numeric"}
      autoComplete="off"
      {...props}
      before={before}
      after={after}
      className={className}
      value={draft ?? atRest}
      aria-invalid={invalid || props["aria-invalid"]}
      onChange={(event) => commit(event.target.value)}
      onBlur={(event) => {
        if (!keepWrong || !invalid) setDraft(null);
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        const direction = { ArrowUp: 1, ArrowDown: -1 }[event.key];
        if (direction) {
          event.preventDefault();
          const next = Math.max(min, Math.min(max, (value ?? 0) + direction * step));
          commit(tidy(next, decimals, maxDecimals));
        }
        onKeyDown?.(event);
      }}
    />
  );
}

export function Textarea({ className, rows = 3, ...props }: ComponentProps<"textarea">) {
  return <textarea rows={rows} className={clsx(CONTROL, "h-auto py-2 touch:h-auto", className)} {...props} />;
}

/** Search as you type. Escape or the button inside clears it. */
export function SearchInput({
  label,
  className,
  onKeyDown,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: string }) {
  const field = useRef<HTMLInputElement>(null);

  // Goes through the DOM so that a controlled parent hears about it like any other edit.
  const clear = () => {
    const input = field.current!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  };

  return (
    <div className={clsx("relative print:hidden", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
      />
      <input
        ref={field}
        type="search"
        aria-label={label}
        placeholder={label}
        className={clsx(CONTROL, "peer pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden")}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.value) {
            event.preventDefault();
            event.stopPropagation();
            clear();
          }
          onKeyDown?.(event);
        }}
        {...props}
      />
      <button
        type="button"
        aria-label="Clear search"
        onClick={clear}
        className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-tag text-ink-3 peer-placeholder-shown:hidden hover:bg-well hover:text-ink touch:right-0 touch:size-10"
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </div>
  );
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className={clsx("relative", className)}>
      <select className={clsx(CONTROL, "appearance-none truncate pr-8")} {...props}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-ink-3"
      />
    </div>
  );
}

type ChoiceProps = Omit<ComponentProps<"input">, "type"> & {
  label: ReactNode;
  /** A second, quieter line. */
  hint?: ReactNode;
  /** Keeps the name for screen readers when the column or row already says it. */
  hideLabel?: boolean;
};

function Choice({
  type,
  label,
  hint,
  hideLabel,
  className,
  mark,
  inputRef,
  ...props
}: ChoiceProps & {
  type: "checkbox" | "radio";
  mark: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <label
      className={clsx(
        "inline-flex cursor-pointer items-start gap-2.5 has-disabled:cursor-not-allowed has-disabled:text-ink-3",
        // The box is small; the place to click is not.
        hideLabel ? "-m-2 p-2 touch:-m-3 touch:p-3 print:invisible" : "touch:min-h-10 touch:py-2.5",
        className,
      )}
    >
      <span className="relative my-0.5 flex size-4 shrink-0">
        <input
          ref={inputRef}
          type={type}
          className={clsx(
            "peer size-4 cursor-[inherit] appearance-none border border-edge bg-paper transition-colors hover:border-ink-2",
            "checked:border-ink checked:bg-ink",
            // Radios count as indeterminate while nobody has chosen one.
            type === "checkbox" && "indeterminate:border-ink indeterminate:bg-ink",
            "disabled:border-line-2 disabled:bg-well",
            type === "radio" ? "rounded-full" : "rounded-tag",
          )}
          {...props}
        />
        {mark}
      </span>
      <span className={hideLabel ? "sr-only" : "min-w-0 text-body"}>
        {label}
        {hint ? <span className="block text-small text-ink-3">{hint}</span> : null}
      </span>
    </label>
  );
}

const MARK = "pointer-events-none absolute inset-0 m-auto size-3 text-paper opacity-0";

export function Checkbox({
  indeterminate = false,
  ...props
}: ChoiceProps & {
  /** Some, not all, of what it stands for is selected. */
  indeterminate?: boolean;
}) {
  return (
    <Choice
      type="checkbox"
      inputRef={(input) => {
        if (input) input.indeterminate = indeterminate;
      }}
      mark={
        <>
          <Check
            aria-hidden="true"
            strokeWidth={3}
            className={clsx(MARK, "peer-checked:opacity-100 peer-indeterminate:opacity-0")}
          />
          <Minus
            aria-hidden="true"
            strokeWidth={3}
            className={clsx(MARK, "peer-indeterminate:opacity-100")}
          />
        </>
      }
      {...props}
    />
  );
}

/** One of several. Give every radio in the group the same name, inside a fieldset with a legend. */
export function Radio(props: ChoiceProps & { inputRef?: Ref<HTMLInputElement> }) {
  return (
    <Choice
      type="radio"
      mark={
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-auto size-1.5 rounded-full bg-paper opacity-0 peer-checked:opacity-100"
        />
      }
      {...props}
    />
  );
}

/** One of several reasons, with none chosen for them. Give it an error, and the focus, when they go on without one. */
export function Reasons({
  legend,
  hideLegend,
  options,
  value,
  onChange,
  error,
  ref,
}: {
  legend: string;
  /** Keeps it for screen readers when the title already asks. */
  hideLegend?: boolean;
  options: { value: string; hint?: string }[];
  value: string | null;
  onChange: (value: string) => void;
  /** What to do when nothing is chosen. */
  error?: string;
  /** The first of them. */
  ref?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-error` : undefined} className="flex flex-col gap-1.5">
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-small font-medium"}>{legend}</legend>
      {error ? (
        <Problem id={`${id}-error`} role="alert">
          {error}
        </Problem>
      ) : null}
      <div className={clsx("flex flex-col touch:gap-0", options.some(({ hint }) => hint) ? "gap-2.5" : "gap-1.5")}>
        {options.map((option, i) => (
          <Radio
            key={option.value}
            inputRef={i === 0 ? ref : undefined}
            name={id}
            label={option.value}
            hint={option.hint}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** On or off, in force at once. For something that waits for a Save button, use a checkbox. */
export function Switch({
  label,
  hint,
  checked,
  onChange,
  disabled,
  className,
}: {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={clsx("flex items-start justify-between gap-4 touch:min-h-10", className)}>
      <span className="min-w-0">
        <label htmlFor={id} className="text-body">
          {label}
        </label>
        {hint ? (
          <span id={`${id}-about`} className="block text-small text-ink-3">
            {hint}
          </span>
        ) : null}
      </span>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? `${id}-about` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={clsx(
          "relative mt-0.5 h-5 w-9 shrink-0 rounded-full border transition-colors duration-150 disabled:opacity-45",
          // The target grows past the track without moving anything.
          "after:absolute after:-inset-3 after:content-['']",
          checked ? "border-ink bg-ink" : "border-edge bg-well hover:border-ink-3",
        )}
      >
        <span
          aria-hidden="true"
          className={clsx(
            "absolute top-0.5 left-0.5 size-3.5 rounded-full transition-transform duration-150",
            checked ? "translate-x-4 bg-paper" : "bg-ink-3",
          )}
        />
      </button>
    </div>
  );
}

/** Moves focus with the arrow keys inside a row of buttons and presses the one it lands on. */
export function stepWithArrows(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  const all = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
  const at = all.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  event.preventDefault();
  const next = all[(at + step + all.length) % all.length];
  next.focus();
  next.click();
}

/** A small set of mutually exclusive views or filters. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      onKeyDown={stepWithArrows}
      className={clsx(
        "inline-flex h-9 items-center gap-0.5 rounded-control bg-well p-0.5 touch:h-11",
        className,
      )}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(option.value)}
            className={clsx(
              "inline-flex h-8 flex-auto items-center justify-center gap-1.5 rounded-[5px] px-3 text-small font-medium whitespace-nowrap transition-colors touch:h-10",
              on ? "bg-paper text-ink shadow-[0_0_0_1px_var(--color-line-2)]" : "text-ink-2 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
