"use client";

import { type KeyboardEvent, type RefObject, useRef } from "react";
import { Field } from "./field";
import { TextArea } from "./text-input";

export interface ReasonFieldProps {
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  hint?: string;
  /** What is wrong and how to fix it: "Add a note saying why you deny this purchase." */
  error?: string | null;
  /** Ready-made reasons. Choosing one fills the field, and it can still be edited. Three or four at most. */
  suggestions?: readonly string[];
  /** Ctrl+Enter or Cmd+Enter in the field. */
  onSubmit?: () => void;
  /** Takes the focus when the dialog around it opens. */
  autoFocus?: boolean;
  ref?: RefObject<HTMLTextAreaElement | null>;
}

const SUGGESTION =
  "rounded-md border border-control px-2.5 py-1 text-left text-sm text-ink transition-colors duration-150 " +
  "hover:bg-sheet-2 active:bg-sheet-3 max-lg:min-h-11 pointer-coarse:min-h-11";

/** Asks why. Every decision and every change to the controls needs a reason, and they are all asked for this way. */
export function ReasonField({
  value,
  onValueChange,
  label = "Reason",
  hint = "Kept in the audit log.",
  error,
  suggestions = [],
  onSubmit,
  autoFocus = false,
  ref,
}: ReasonFieldProps) {
  const own = useRef<HTMLTextAreaElement>(null);
  const field = ref ?? own;

  function submitOnCommand(event: KeyboardEvent) {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || !onSubmit) return;
    event.preventDefault();
    onSubmit();
  }

  return (
    <div className="flex flex-col gap-2">
      <Field label={label} hint={hint} error={error} required>
        <TextArea
          ref={field}
          rows={2}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={submitOnCommand}
          data-autofocus={autoFocus ? "" : undefined}
        />
      </Field>
      {suggestions.length > 0 ? (
        <ul aria-label="Ready-made reasons" className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => (
            <li key={suggestion}>
              {/* Not a Button, which never wraps: a reason is a sentence. */}
              <button
                type="button"
                className={SUGGESTION}
                onClick={() => {
                  onValueChange(suggestion);
                  field.current?.focus();
                }}
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
