"use client";

import { useState } from "react";
import { Field, NumberInput, Textarea, TextInput } from "@/components/ui";
import { count } from "@/lib/format";
import { GAPS, type GapId } from "@/lib/pitch";
import type { Values } from "@/lib/pitch-board";
import { FIELDS, MAX_PRICE } from "@/lib/roi-fields";

/** Answers that take a sentence. */
const LONG: GapId[] = ["heard", "now", "customers", "use"];
const LONGEST = 200;

export type Fill = (id: GapId, value: string | number | null) => void;

/** Takes the cursor to a field that is on show. False when it is not. */
export function focusField(id: GapId): boolean {
  const field = document.querySelector<HTMLElement>(`[data-gap="${id}"] :is(input, textarea)`);
  field?.focus();
  return field !== null;
}

/** One thing only the presenter knows. The script and the calculator use it as it is typed. */
export function GapField({
  id,
  values,
  guess,
  onFill,
  autoFocus,
}: {
  id: GapId;
  values: Values;
  /** What the calculator uses for requests a day while nobody has said. */
  guess: number;
  onFill: Fill;
  autoFocus?: boolean;
}) {
  // The answer comes back from the other window a moment later. What is being typed stands until then.
  const [draft, setDraft] = useState<string | null>(null);
  const { label, hint } = GAPS[id];

  if (id === "requests" || id === "price") {
    const requests = id === "requests";
    return (
      <div data-gap={id}>
        <Field
          label={label}
          hint={requests ? `We use ${count(guess)} until you know theirs.` : "Leave it empty and nobody sees one."}
        >
          {(field, aria) => (
            <NumberInput
              id={field}
              {...aria}
              autoFocus={autoFocus}
              value={values[id]}
              min={requests ? 1 : 0}
              max={requests ? FIELDS.requestsPerDay.max : MAX_PRICE}
              step={requests ? 1 : 50}
              before={requests ? undefined : "$"}
              onChange={(value) => onFill(id, value)}
            />
          )}
        </Field>
      </div>
    );
  }

  const text = {
    autoFocus,
    value: draft ?? values[id],
    maxLength: LONGEST,
    autoComplete: "off",
    onChange: (event: { target: { value: string } }) => {
      setDraft(event.target.value);
      onFill(id, event.target.value);
    },
    onBlur: () => setDraft(null),
  };
  return (
    <div data-gap={id}>
      <Field label={label} hint={hint}>
        {(field, aria) =>
          LONG.includes(id) ? (
            <Textarea id={field} rows={2} {...aria} {...text} />
          ) : (
            <TextInput id={field} {...aria} {...text} />
          )
        }
      </Field>
    </div>
  );
}
