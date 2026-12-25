"use client";

import { type KeyboardEvent, useRef, useState } from "react";
import { clamp } from "@/lib/utils";
import { FIELDS, type RoiField, parseAmount, sliderRange } from "./roi-fields";
import { fieldText } from "./roi-words";

/** Words for a slider's bare number: "27 percent", "3,100 dollars". */
function spoken(field: RoiField, value: number): string {
  const unit = { count: "", percent: " percent", money: " dollars" }[FIELDS[field].kind];
  return `${value.toLocaleString("en-US")}${unit}`;
}

/** One number with two handles, a slider and a text box, that always agree. */
export function useAmount({
  field,
  label,
  usual,
  value,
  onChange,
}: {
  field: RoiField;
  label: string;
  /** What this trade starts from. The slider is scaled around it. */
  usual: number;
  value: number;
  onChange: (value: number) => void;
}) {
  /** The largest value so far. The slider may stretch to fit it, never shrink under a thumb. */
  const [reach, setReach] = useState(value);
  if (value > reach) setReach(value);
  const range = sliderRange(field, usual, Math.max(reach, value));

  /** What is being typed, which may not be a number yet. */
  const [draft, setDraft] = useState<string | null>(null);
  const before = useRef(value);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const direction = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (direction) {
      event.preventDefault();
      setDraft(null);
      onChange(clamp(value + direction * range.step, 0, FIELDS[field].most));
    } else if (event.key === "Enter") {
      setDraft(null);
      event.currentTarget.select();
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setDraft(null);
      onChange(before.current);
      event.currentTarget.blur();
    }
  };

  return {
    slider: { label, value, onValueChange: onChange, valueText: spoken(field, value), ...range },
    input: {
      inputMode: "decimal" as const,
      autoComplete: "off",
      "data-testid": `roi-input-${field}`,
      "aria-invalid":
        (draft !== null && draft.trim() !== "" && parseAmount(field, draft) === null) || undefined,
      value: draft ?? fieldText(field, value),
      onFocus(event: { currentTarget: HTMLInputElement }) {
        before.current = value;
        event.currentTarget.select();
      },
      onChange(event: { target: HTMLInputElement }) {
        setDraft(event.target.value);
        const next = parseAmount(field, event.target.value);
        if (next !== null) onChange(next);
      },
      onBlur: () => setDraft(null),
      onKeyDown,
    },
  };
}
