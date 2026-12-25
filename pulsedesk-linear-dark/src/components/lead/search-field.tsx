"use client";

import { Search, X } from "lucide-react";
import type { KeyboardEvent, Ref } from "react";
import { IconButton, Input, Kbd } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Longer than any name, and as long as a link may carry. */
const LONGEST = 120;

/**
 * A search box above a list. Escape clears it, then leaves it. Enter and the down
 * arrow go on into the list. Registering the hotkey is the caller's job.
 */
export function SearchField({
  label,
  placeholder,
  value,
  onValueChange,
  onEnterList,
  hotkey,
  inputRef,
  className,
}: {
  /** Read out, not shown. */
  label: string;
  placeholder: string;
  value: string;
  onValueChange: (value: string) => void;
  /** Focuses the first result. */
  onEnterList?: () => void;
  hotkey?: string;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      if (value) onValueChange("");
      else event.currentTarget.blur();
    }
    if ((event.key === "Enter" || event.key === "ArrowDown") && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onEnterList?.();
    }
  };
  return (
    <div role="search" className={cn("relative", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-ink-3"
        strokeWidth={1.75}
      />
      <Input
        ref={inputRef}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={LONGEST}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={onKeyDown}
        className="pr-9 pl-8 pointer-coarse:pr-11"
      />
      {value ? (
        <IconButton
          icon={X}
          label="Clear search"
          size="sm"
          onClick={(event) => {
            onValueChange("");
            event.currentTarget.parentElement?.querySelector("input")?.focus();
          }}
          className="absolute top-1/2 right-0.5 -translate-y-1/2"
        />
      ) : (
        hotkey && (
          <Kbd
            keys={hotkey}
            className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2"
          />
        )
      )}
    </div>
  );
}
