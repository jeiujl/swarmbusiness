"use client";

import { useEffect, useId, useRef, useState, type Ref } from "react";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { Check } from "./fields";

/* Live filters for the review desk and the statement. They change the list the moment they
   are pressed, and each option says how many jobs it would leave. */

interface FilterOption<T extends string> {
  value: T;
  label: string;
  /** Jobs this option would show. Take it from jobFacets. */
  count?: number;
}

interface FilterTogglesProps<T extends string> {
  /** Names the group: "Desk". */
  label: string;
  /** What "no choice" is called: "All desks". */
  allLabel: string;
  allCount?: number;
  options: ReadonlyArray<FilterOption<T>>;
  chosen: readonly T[];
  onChange: (chosen: T[]) => void;
  /** Only one at a time. Pressing the chosen one again clears it. */
  single?: boolean;
  className?: string;
}

/** A few options, all in view. */
export function FilterToggles<T extends string>({
  label,
  allLabel,
  allCount,
  options,
  chosen,
  onChange,
  single,
  className,
}: FilterTogglesProps<T>) {
  const toggle = (value: T) => {
    if (chosen.includes(value)) onChange(chosen.filter((other) => other !== value));
    else onChange(single ? [value] : [...chosen, value]);
  };
  return (
    <div role="group" aria-label={label} className={cx("flex flex-wrap gap-x-6", className)}>
      <Toggle
        label={allLabel}
        count={allCount}
        pressed={chosen.length === 0}
        onPress={() => onChange([])}
      />
      {options.map((option) => (
        <Toggle
          key={option.value}
          label={option.label}
          count={option.count}
          pressed={chosen.includes(option.value)}
          onPress={() => toggle(option.value)}
        />
      ))}
    </div>
  );
}

function Toggle({
  label,
  count,
  pressed,
  onPress,
}: {
  label: string;
  count?: number;
  pressed: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cx(
        "flex min-h-11 items-center gap-2 border-b text-sm font-medium transition-colors duration-150",
        pressed ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink",
      )}
    >
      {label}
      {count !== undefined ? (
        <span className="figures font-normal text-ink-3">{formatNumber(count)}</span>
      ) : null}
    </button>
  );
}

interface FilterMenuProps<T extends string> {
  /** Names the filter: "Reason". */
  label: string;
  /** What "no choice" is called: "Any". */
  allLabel?: string;
  options: ReadonlyArray<FilterOption<T>>;
  chosen: readonly T[];
  onChange: (chosen: T[]) => void;
  /** Which edge of the button the list lines up with. */
  align?: "left" | "right";
  className?: string;
}

/** Many options, folded away. Options that would show nothing are left out of the list. */
export function FilterMenu<T extends string>({
  label,
  allLabel = "Any",
  options,
  chosen,
  onChange,
  align = "left",
  className,
}: FilterMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const leave = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", leave);
    document.addEventListener("focusin", leave);
    return () => {
      document.removeEventListener("pointerdown", leave);
      document.removeEventListener("focusin", leave);
    };
  }, [open]);

  const offered = options.filter(
    (option) => option.count === undefined || option.count > 0 || chosen.includes(option.value),
  );
  const only = chosen.length === 1 ? options.find((option) => option.value === chosen[0]) : null;
  const summary = only
    ? only.label
    : chosen.length > 1
      ? `${formatNumber(chosen.length)} chosen`
      : allLabel;

  return (
    <div
      ref={root}
      className={cx("relative", className)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className={cx(
          "flex min-h-11 items-center gap-2 border-b text-sm font-medium transition-colors duration-150",
          open || chosen.length > 0
            ? "border-ink text-ink"
            : "border-transparent text-ink-3 hover:text-ink",
        )}
      >
        <span className="font-normal text-ink-3">{label}</span>
        <span className="max-w-[16rem] truncate">{summary}</span>
      </button>
      <div
        id={panelId}
        role="group"
        aria-label={label}
        hidden={!open}
        className={cx(
          "absolute top-full z-30 max-h-[min(26rem,60svh)] w-[min(21rem,calc(100vw-2.5rem))] overflow-y-auto overscroll-contain border border-ink bg-canvas px-5 py-3",
          align === "right" ? "right-0" : "left-0",
        )}
      >
        {offered.length === 0 ? (
          <p className="py-2.5 text-sm text-ink-3">Nothing to filter by in these jobs.</p>
        ) : (
          offered.map((option) => (
            <Check
              key={option.value}
              label={option.label}
              aside={option.count === undefined ? undefined : formatNumber(option.count)}
              checked={chosen.includes(option.value)}
              onChange={(on) =>
                onChange(
                  on
                    ? [...chosen, option.value]
                    : chosen.filter((other) => other !== option.value),
                )
              }
            />
          ))
        )}
        {chosen.length > 0 ? (
          <button
            type="button"
            className="link mt-1 min-h-11 text-sm text-ink-2"
            onClick={() => {
              onChange([]);
              button.current?.focus();
            }}
          >
            Clear {label.toLowerCase()}
          </button>
        ) : null}
      </div>
    </div>
  );
}

interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** The key that jumps here, printed at the end of the field: "/". */
  shortcut?: string;
  className?: string;
  ref?: Ref<HTMLInputElement>;
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder,
  shortcut,
  className,
  ref,
}: SearchFieldProps) {
  const id = useId();
  return (
    <div
      className={cx(
        "flex h-12 items-center gap-3 border-b border-ink-3 transition-colors duration-150 focus-within:border-ink hover:border-ink",
        className,
      )}
    >
      <label htmlFor={id} className="shrink-0 text-sm text-ink-3">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={120}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (value) onChange("");
          else event.currentTarget.blur();
        }}
        className="h-full min-w-0 flex-1 appearance-none border-0 bg-transparent text-base text-ink outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          className="link min-h-11 shrink-0 text-sm text-ink-2"
          onClick={() => onChange("")}
        >
          Clear
        </button>
      ) : shortcut ? (
        <kbd className="figures hidden shrink-0 text-sm text-ink-3 [@media(hover:hover)]:block">
          {shortcut}
        </kbd>
      ) : null}
    </div>
  );
}
