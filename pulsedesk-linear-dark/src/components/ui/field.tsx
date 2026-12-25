"use client";

import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

/* 16px on touch screens: anything smaller makes iOS zoom the page on focus. */
const CONTROL =
  "w-full rounded-md border bg-raised px-2.5 text-sm text-ink transition-[border-color] duration-120 placeholder:text-ink-3 not-disabled:hover:border-line-strong not-disabled:focus:border-white/45 focus:outline-hidden disabled:cursor-not-allowed disabled:bg-transparent disabled:text-ink-3 aria-invalid:border-missed not-disabled:aria-invalid:hover:border-missed not-disabled:aria-invalid:focus:border-missed-ink pointer-coarse:text-lg";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(CONTROL, "h-8 pointer-coarse:h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(CONTROL, "block min-h-20 resize-y py-1.5 pointer-coarse:py-2.5", className)}
      {...props}
    />
  );
}

export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

/** Label, control, hint and error with the ids wired up. */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: (props: FieldControlProps) => ReactNode;
}) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        "aria-describedby": note ? `${id}-note` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={cn("text-xs", error ? "text-missed-ink" : "text-ink-3")}>
          {note}
        </p>
      )}
    </div>
  );
}
