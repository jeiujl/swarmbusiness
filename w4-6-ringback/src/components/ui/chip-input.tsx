"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Chip, type ChipProps } from "./chip";
import { useControlWiring } from "./field";

const tidy = (text: string) => text.trim().replace(/\s+/g, " ");
const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();

/** "burst, no heat" as separate entries. A comma or a line break ends one. */
export function splitEntries(text: string): string[] {
  return text.split(/[,\n]/).map(tidy).filter(Boolean);
}

/** Adds what is new and reports what was already there, ignoring case. */
export function mergeEntries(current: readonly string[], entries: readonly string[]) {
  const next = [...current];
  const added: string[] = [];
  const repeated: string[] = [];
  for (const entry of entries) {
    const known = next.find((item) => same(item, entry));
    if (known === undefined) {
      next.push(entry);
      added.push(entry);
    } else {
      repeated.push(known);
    }
  }
  return { next, added, repeated };
}

export interface ChipInputProps {
  /** Names the box when it is not inside a Field. */
  "aria-label"?: string;
  value: readonly string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  tone?: ChipProps["tone"];
  /** The longest an entry may be, in characters. */
  maxLength?: number;
  /** The most entries the list may hold. */
  maxEntries?: number;
  className?: string;
}

/**
 * A list of short entries: emergency words, neighbourhoods. Enter or a comma adds, pasting a list adds
 * all of it, Backspace in an empty box takes the last one back out.
 */
export function ChipInput({
  value,
  onChange,
  placeholder = "Add another",
  tone,
  maxLength = Infinity,
  maxEntries = Infinity,
  className,
  ...rest
}: ChipInputProps) {
  const wiring = useControlWiring({});
  const [draft, setDraft] = useState("");
  const [news, setNews] = useState("");
  /** Why an entry was not taken. Shown under the box as well as read out. */
  const [refusal, setRefusal] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const removers = useRef(new Map<string, HTMLButtonElement>());

  const add = (text: string) => {
    const entries = splitEntries(text);
    const fitting = entries.filter((entry) => entry.length <= maxLength);
    const { next, added, repeated } = mergeEntries(value, fitting);
    const taken = added.slice(0, Math.max(0, maxEntries - value.length));
    const left = added.slice(taken.length);
    if (taken.length > 0) onChange(next.slice(0, value.length + taken.length));

    const repeat = repeated.at(-1);
    if (left.length > 0) setRefusal(`The list is full at ${maxEntries}. Take one out first.`);
    else if (fitting.length < entries.length) {
      setRefusal(`Too long. Keep each one to ${maxLength} characters.`);
    } else setRefusal(repeat === undefined ? null : `${repeat} is already on the list.`);
    setNews(taken.length > 0 ? `Added ${taken.join(", ")}.` : "");
    // One that only needs room stays in the box, ready for when there is some.
    setDraft(left.length === 1 ? (left[0] ?? "") : "");
  };

  const remove = (entry: string) => {
    onChange(value.filter((item) => item !== entry));
    setNews(`Removed ${entry}.`);
    setRefusal(null);
  };

  const removeByButton = (entry: string, index: number) => {
    // The button that had focus is about to go, so hand focus to a neighbour that stays.
    const neighbour = value[index + 1] ?? value[index - 1];
    const next = neighbour === undefined ? input.current : removers.current.get(neighbour);
    next?.focus();
    remove(entry);
  };

  return (
    <div className={className}>
      <div
        onPointerDown={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          input.current?.focus();
        }}
        className="flex min-h-10 cursor-text flex-wrap items-center gap-1.5 rounded-sm border border-field-edge bg-field p-1.5 transition-colors duration-100 hover:border-steel-500 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-(--ring)"
      >
        {value.length > 0 && (
          <ul className="contents">
            {value.map((entry, index) => (
              <li key={entry} className="flex max-w-full">
                <Chip
                  label={entry}
                  tone={tone}
                  onRemove={() => removeByButton(entry, index)}
                  removeRef={(node) => {
                    if (node) removers.current.set(entry, node);
                    else removers.current.delete(entry);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        <input
          ref={input}
          {...wiring}
          {...rest}
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          value={draft}
          maxLength={maxLength === Infinity ? undefined : maxLength}
          placeholder={placeholder}
          onChange={(event) => {
            const text = event.target.value;
            if (/[,\n]/.test(text)) add(text);
            else {
              setDraft(text);
              setRefusal(null);
            }
          }}
          onPaste={(event) => {
            const text = event.clipboardData.getData("text");
            if (!/[,\n]/.test(text)) return;
            event.preventDefault();
            add(`${draft}${text}`);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              if (tidy(draft)) add(draft);
            } else if (event.key === "Backspace" && draft === "") {
              const last = value.at(-1);
              if (last !== undefined) remove(last);
            }
          }}
          onBlur={() => {
            if (tidy(draft)) add(draft);
          }}
          className="h-7 min-w-32 flex-1 bg-transparent px-1.5 text-base outline-none placeholder:text-muted pointer-coarse:h-10 pointer-coarse:text-[1rem]"
        />
      </div>
      <p className={cn("mt-1.5 text-sm text-muted", !refusal && "sr-only")} role="status">
        {refusal ?? news}
      </p>
    </div>
  );
}
