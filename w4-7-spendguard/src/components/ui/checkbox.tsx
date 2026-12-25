"use client";

import { Check, Minus } from "lucide-react";
import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type" | "checked" | "onChange"> {
  label: ReactNode;
  hint?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Some but not all of the things it stands for are on. Shown as a dash. */
  mixed?: boolean;
  className?: string;
}

export function Checkbox({ label, hint, checked, onCheckedChange, mixed = false, disabled, className, ...rest }: CheckboxProps) {
  const hintId = useId();
  const Mark = mixed ? Minus : Check;
  return (
    <label
      className={cn(
        "group flex items-start gap-2.5 text-base max-lg:min-h-11 max-lg:py-2.5 pointer-coarse:min-h-11 pointer-coarse:py-2.5",
        disabled ? "cursor-not-allowed text-ink-3" : "cursor-pointer",
        className,
      )}
    >
      <span className="relative mt-0.5 flex size-4 shrink-0">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby={hint ? hintId : undefined}
          ref={(input) => {
            // There is no attribute for this state, only a property.
            if (input) input.indeterminate = mixed;
          }}
          onChange={(event) => onCheckedChange(event.target.checked)}
          className={cn(
            "peer size-4 cursor-[inherit] appearance-none rounded-sm border border-control transition-colors duration-150",
            "group-hover:border-ink-2 checked:border-ink checked:bg-ink checked:mark-fill",
            "indeterminate:border-ink indeterminate:bg-ink indeterminate:mark-fill",
            "disabled:border-line disabled:group-hover:border-line disabled:checked:bg-sheet-3 disabled:indeterminate:bg-sheet-3",
          )}
          {...rest}
        />
        <Mark
          size={12}
          strokeWidth={3}
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 m-auto opacity-0 peer-checked:opacity-100 peer-indeterminate:opacity-100",
            "forced-colors:text-[Canvas]!",
            disabled ? "text-ink-3" : "text-ink-inverse",
          )}
        />
      </span>
      <span className="min-w-0">
        {label}
        {hint ? (
          <span id={hintId} className="block text-xs text-ink-2">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}
