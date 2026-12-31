"use client";

import clsx from "clsx";
import { Search } from "lucide-react";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * A search field with its results right below it. The caller filters; this
 * handles the keyboard, the highlight and what screen readers hear. Focus stays
 * in the field while Up and Down move through the results.
 */
export function SearchList<T>({
  label,
  placeholder = label,
  query,
  onQuery,
  items,
  itemKey,
  children,
  isCurrent,
  onPick,
  empty,
  className,
  listClassName,
}: {
  label: string;
  placeholder?: string;
  query: string;
  onQuery: (query: string) => void;
  items: T[];
  itemKey: (item: T) => string;
  /** One row. */
  children: (item: T) => ReactNode;
  /** Marks the choice already in force. */
  isCurrent?: (item: T) => boolean;
  onPick: (item: T) => void;
  /** Shown instead of rows: what to try when nothing matches. */
  empty: ReactNode;
  className?: string;
  listClassName?: string;
}) {
  const id = useId();
  const [picked, setPicked] = useState(0);
  const at = Math.min(picked, items.length - 1);

  const move = (to: number) => {
    setPicked(to);
    document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: "nearest" });
  };

  function onKeyDown(event: KeyboardEvent) {
    const last = items.length - 1;
    const to = { ArrowDown: at === last ? 0 : at + 1, ArrowUp: at <= 0 ? last : at - 1 }[event.key];
    if (to !== undefined && last >= 0) {
      event.preventDefault();
      move(to);
    } else if (event.key === "Enter" && items[at]) {
      event.preventDefault();
      onPick(items[at]);
    }
  }

  return (
    <div className={clsx("flex min-h-0 flex-col", className)}>
      <div className="relative border-b border-line">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
        />
        <input
          data-autofocus
          role="combobox"
          aria-label={label}
          aria-expanded={items.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={items.length > 0 ? `${id}-${at}` : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query}
          // Words that stand there already are a first guess: the first letter takes their place.
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            setPicked(0);
            onQuery(event.target.value);
          }}
          onKeyDown={onKeyDown}
          className="h-10 w-full rounded-t-[inherit] bg-transparent pr-3 pl-9 text-body outline-none touch:h-12"
        />
      </div>
      <ul
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        // The field moves through it. Left alone, the browser makes a scrolling list a stop of its own.
        tabIndex={-1}
        className={clsx("max-h-72 min-h-0 overflow-y-auto overscroll-contain p-1", listClassName)}
      >
        {items.map((item, i) => (
          <li
            key={itemKey(item)}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            aria-current={isCurrent?.(item) || undefined}
            onPointerMove={() => i !== at && setPicked(i)}
            // Keeps focus in the field, so the list does not close under the click.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onPick(item)}
            className={clsx("cursor-pointer rounded-control px-2.5 py-2 touch:min-h-10", i === at && "bg-well")}
          >
            {children(item)}
          </li>
        ))}
      </ul>
      {items.length === 0 ? <p className="px-3.5 pb-3.5 text-small text-ink-2">{empty}</p> : null}
    </div>
  );
}
