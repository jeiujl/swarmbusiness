import { useRef } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import type { FilterWord } from "@/lib/call-log";
import { NO_FILTERS, type CallFilters } from "@/lib/call-filters";
import { cn } from "@/lib/cn";

export interface FilterWordsProps {
  words: readonly FilterWord[];
  onChange: (filters: CallFilters) => void;
  /** Called when the last word has gone, and with it the button that had the focus. */
  onEmptied: () => void;
  className?: string;
}

/** What is being filtered, in words that each come off, and one button for all of them. */
export function FilterWords({ words, onChange, onEmptied, className }: FilterWordsProps) {
  const row = useRef<HTMLUListElement>(null);
  if (words.length === 0) return null;

  const remove = (index: number, without: CallFilters) => {
    // Drawn at once, so the focus has somewhere to go before the browser drops it.
    flushSync(() => onChange(without));
    const left = row.current?.querySelectorAll("button") ?? [];
    const next = left[Math.min(index, left.length - 1)];
    if (next) next.focus();
    else onEmptied();
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <ul ref={row} aria-label="Filtered by" className="flex min-w-0 flex-wrap gap-2">
        {words.map(({ id, label, without }, index) => (
          <li key={id} className="flex max-w-full min-w-0">
            <Chip
              label={label}
              tone={id === "after" && label === "After hours" ? "orange" : "plain"}
              onRemove={() => remove(index, without)}
            />
          </li>
        ))}
      </ul>
      <Button
        variant="quiet"
        onClick={() => {
          flushSync(() => onChange(NO_FILTERS));
          onEmptied();
        }}
      >
        Clear all
      </Button>
    </div>
  );
}
