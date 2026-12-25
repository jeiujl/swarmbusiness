"use client";

import { type ChangeEvent, type FocusEvent, type KeyboardEvent, useState } from "react";
import { announce } from "./announcer";
import { clamp, type Range, stepFrom } from "./number-text";

export interface NumberEntryOptions extends Range {
  /** The committed value. Null shows an empty field. */
  value: number | null;
  /** Called once per change, on Enter, on leaving the field, and on each arrow key step. */
  onCommit: (value: number) => void;
  /** Called when a person empties the field. Without it, an emptied field goes back to its last value. */
  onClear?: () => void;
  /** What one press of an arrow key adds. Page Up and Page Down add ten times as much. */
  step: number;
  parse: (text: string) => number | null;
  format: (value: number) => string;
}

/**
 * Typing changes a draft, not the value. The draft is committed on Enter or on leaving the field, clamped to the
 * range, and thrown away on Escape. Anything that cannot be read puts the last value back.
 */
export function useNumberEntry({ value, onCommit, onClear, min, max, step, parse, format }: NumberEntryOptions) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value === null ? "" : format(value);
  const text = draft ?? shown;

  function commit(next: number) {
    const kept = clamp(next, { min, max });
    setDraft(null);
    if (kept !== next) {
      const end = kept === max ? "The largest" : "The smallest";
      announce(`${end} allowed is ${format(kept)}. Set to ${format(kept)}.`);
    }
    if (kept !== value) onCommit(kept);
  }

  function finish() {
    if (draft === null) return;
    if (draft.trim() === "" && onClear) {
      setDraft(null);
      if (value !== null) onClear();
      return;
    }
    const parsed = parse(draft);
    if (parsed === null) {
      setDraft(null);
      const outcome = shown ? `Kept ${shown}.` : "The field is still empty.";
      if (draft.trim() !== "") announce(`"${draft.trim()}" cannot be used here. ${outcome}`);
      return;
    }
    commit(parsed);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      finish();
      return;
    }
    if (event.key === "Escape" && draft !== null) {
      // Escape drops the draft first. A second Escape reaches the dialog around the field.
      event.preventDefault();
      event.stopPropagation();
      setDraft(null);
      return;
    }
    const direction = { ArrowUp: 1, PageUp: 1, ArrowDown: -1, PageDown: -1 }[event.key] as 1 | -1 | undefined;
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const by = event.key.startsWith("Page") || event.shiftKey ? step * 10 : step;
    const from = (draft === null ? value : parse(draft)) ?? min;
    commit(clamp(stepFrom(from, by, direction), { min, max }));
  }

  return {
    text,
    inputProps: {
      type: "text",
      role: "spinbutton",
      autoComplete: "off",
      spellCheck: false,
      value: text,
      "aria-valuemin": min,
      "aria-valuemax": max,
      "aria-valuenow": value ?? undefined,
      "aria-valuetext": shown || undefined,
      onChange: (event: ChangeEvent<HTMLInputElement>) => setDraft(event.target.value),
      onFocus: (event: FocusEvent<HTMLInputElement>) => event.target.select(),
      onBlur: finish,
      onKeyDown,
    },
  };
}
