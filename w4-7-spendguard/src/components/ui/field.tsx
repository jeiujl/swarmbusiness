"use client";

import { CircleAlert } from "lucide-react";
import { createContext, type ReactNode, useContext, useId } from "react";
import { cn } from "@/lib/cn";

interface FieldWiring {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldWiring | null>(null);

export interface FieldProps {
  label: ReactNode;
  /** Help that is always visible, under the label. */
  hint?: ReactNode;
  /** What is wrong and how to fix it. Marks the control as invalid while it is set. */
  error?: ReactNode;
  required?: boolean;
  /** Keeps the label for screen readers only. Use it when the surroundings already say what the control is. */
  hideLabel?: boolean;
  /** One control: TextInput, TextArea, Select, NumberInput or MoneyInput. A SearchInput names itself and stands alone. */
  children: ReactNode;
  className?: string;
}

/** A label, a control, and its hint and error, connected for assistive technology. */
export function Field({ label, hint, error, required = false, hideLabel = false, children, className }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext value={{ id, describedBy, invalid: Boolean(error), required }}>
      <div data-field="" className={cn("flex flex-col gap-1.5", className)}>
        <div className={hideLabel ? "sr-only" : undefined}>
          <label htmlFor={id} className="text-sm font-medium">
            {label}
          </label>
          {hint ? (
            <p id={hintId} className="text-xs text-ink-2">
              {hint}
            </p>
          ) : null}
        </div>
        {children}
        {error ? (
          <p id={errorId} className="flex items-start gap-1.5 text-sm font-medium">
            <CircleAlert size={14} strokeWidth={2.25} aria-hidden className="mt-0.5 shrink-0" />
            {error}
          </p>
        ) : null}
      </div>
    </FieldContext>
  );
}

interface ControlProps {
  id?: string;
  required?: boolean;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
}

/**
 * What a control takes from the Field around it, unless it was given its own. Returns only these four, so spreading
 * the result never overwrites a handler. A control without a Field needs its own `aria-label`.
 */
export function useFieldControl(own: ControlProps): ControlProps {
  const field = useContext(FieldContext);
  return {
    id: own.id ?? field?.id,
    required: own.required ?? (field?.required || undefined),
    "aria-describedby": own["aria-describedby"] ?? field?.describedBy,
    "aria-invalid": own["aria-invalid"] ?? (field?.invalid || undefined),
  };
}

/**
 * The box around every text control. An invalid one gets a full ink border and an icon beside its message, not red:
 * red means a purchase was denied. The 2px ring is kept for focus alone.
 */
export const CONTROL_BOX =
  "w-full rounded-md border border-control bg-transparent text-ink transition-colors duration-150 " +
  "placeholder:text-ink-3 hover:border-ink-2 " +
  "aria-invalid:border-ink focus-visible:outline-2 focus-visible:outline-offset-0 " +
  "disabled:cursor-not-allowed disabled:border-line disabled:bg-sheet-2 disabled:text-ink-3 disabled:hover:border-line";

/** Text is 16px on phones, because iOS zooms in on a focused control with anything smaller. */
export const CONTROL_TEXT = {
  sm: "text-sm max-lg:text-lg",
  md: "text-base max-lg:text-lg",
} as const;
