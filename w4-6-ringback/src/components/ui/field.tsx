"use client";

import { createContext, useContext, useId, useMemo } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FieldWiring {
  id: string;
  labelId: string;
  describedBy: string | undefined;
  invalid: boolean;
}

const FieldContext = createContext<FieldWiring | null>(null);

export interface FieldProps {
  label: ReactNode;
  /** Helps before the mistake: "Texts go out as soon as the call rings out." */
  hint?: ReactNode;
  /** Says what is wrong and how to fix it. Replaces the hint and marks the control invalid. */
  error?: ReactNode;
  /**
   * Labels a set of controls rather than one: a Segmented, a row of time inputs, a list of
   * checkboxes.
   */
  group?: boolean;
  /** Any control from this folder. It picks up its id, description and error from here. */
  children: ReactNode;
  className?: string;
}

/** A label, its control and the words that go with them, all wired together. */
export function Field({ label, hint, error, group = false, children, className }: FieldProps) {
  const id = useId();
  const note = error ?? hint;
  const wiring = useMemo<FieldWiring>(
    () => ({
      id: `${id}control`,
      labelId: `${id}label`,
      describedBy: note ? `${id}note` : undefined,
      invalid: Boolean(error),
    }),
    [id, note, error],
  );
  const labelClass = "mb-1.5 block w-fit font-medium text-ink";

  return (
    <FieldContext value={wiring}>
      <div
        className={cn("min-w-0", className)}
        {...(group && {
          role: "group",
          "aria-labelledby": wiring.labelId,
          "aria-describedby": wiring.describedBy,
        })}
      >
        {group ? (
          <span id={wiring.labelId} className={labelClass}>
            {label}
          </span>
        ) : (
          <label id={wiring.labelId} htmlFor={wiring.id} className={labelClass}>
            {label}
          </label>
        )}
        {children}
        {note && (
          <p
            id={wiring.describedBy}
            className={cn("mt-1.5 text-sm", error ? "font-medium text-red-700" : "text-muted")}
          >
            {note}
          </p>
        )}
      </div>
    </FieldContext>
  );
}

export interface ControlWiring {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
}

/** What a control inside a Field spreads onto itself. Props set on the control win. */
export function useControlWiring(own: ControlWiring): ControlWiring {
  const field = useContext(FieldContext);
  return {
    id: own.id ?? field?.id,
    "aria-describedby": own["aria-describedby"] ?? field?.describedBy,
    "aria-invalid": own["aria-invalid"] ?? (field?.invalid || undefined),
  };
}

/** For controls made of several inputs, which are named by the label rather than pointed at by it. */
export function useFieldLabelId(): string | undefined {
  return useContext(FieldContext)?.labelId;
}
