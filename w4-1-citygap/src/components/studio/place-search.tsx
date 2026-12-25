"use client";

import { MapPin, Search, X } from "lucide-react";
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn, IconButton } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import { findPlaces, placesOf, type Place } from "./places";

/** Finds a neighborhood or a storefront by name and opens it. */
export function PlaceSearch({ model, className }: { model: CityModel; className?: string }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const places = useMemo(() => placesOf(model), [model]);
  const found = useMemo(() => findPlaces(places, text), [places, text]);
  const query = text.trim();
  const showList = open && query !== "";
  const optionId = (index: number) => `${id}-${index}`;

  function choose({ kind, id: placeId }: Place) {
    const { selectNeighborhood, selectVacancy } = useUiStore.getState();
    if (kind === "neighborhood") selectNeighborhood(placeId);
    else selectVacancy(placeId, model.vacancyById.get(placeId)?.neighborhoodId);
    clear();
  }

  function clear() {
    setText("");
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (text === "") return;
      event.preventDefault();
      clear();
    } else if (event.key === "Enter") {
      const place = found[Math.max(0, active)];
      if (showList && place) choose(place);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && found.length > 0) {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const from = active === -1 && step === -1 ? 0 : active;
      setActive((from + step + found.length) % found.length);
    }
  }

  return (
    <div className={cn("relative", className)}>
      <Search
        size={15}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-3"
      />
      <input
        ref={input}
        role="combobox"
        aria-label="Search neighborhoods and addresses"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={`${id}-list`}
        aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
        placeholder="Neighborhood or address"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className={cn(
          "h-9 w-full rounded-sm border border-rule-strong bg-raised pl-8 text-body placeholder:text-ink-3 hover:border-ink pointer-coarse:h-11 pointer-coarse:text-[1rem]",
          text ? "pr-8" : "pr-2",
        )}
      />
      {text ? (
        <span className="absolute inset-y-0 right-1 flex items-center">
          <IconButton
            label="Clear the search"
            size="sm"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              clear();
              input.current?.focus();
            }}
          >
            <X size={14} aria-hidden="true" />
          </IconButton>
        </span>
      ) : null}
      <div
        className={cn(
          "absolute top-full left-0 z-30 mt-1 w-full min-w-75 rounded-md border border-rule-strong bg-raised shadow-lift",
          !showList && "hidden",
        )}
      >
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Matches"
          className="scroll-quiet max-h-90 overflow-y-auto overscroll-contain"
        >
          {found.map((place, index) => (
            <li
              key={`${place.kind} ${place.id}`}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(place)}
              className="flex min-h-10 cursor-pointer items-center gap-2.5 px-3 py-1.5 aria-selected:bg-pressed pointer-coarse:min-h-11"
            >
              {place.kind === "neighborhood" ? (
                <MapPin size={15} aria-hidden="true" className="shrink-0 text-ink-3" />
              ) : (
                <OpenSquare />
              )}
              <span className="min-w-0">
                <span className="block truncate font-medium">{place.label}</span>
                <span className="block truncate text-caption text-ink-2">{place.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        {showList && found.length === 0 ? (
          <p className="px-3 py-2.5 text-body text-ink-2">
            Nothing matches “{query}”. Try a street, such as Queen, or a neighborhood.
          </p>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {!showList
          ? ""
          : found.length === 0
            ? `Nothing matches ${query}`
            : format.plural(found.length, "match", "matches")}
      </p>
    </div>
  );
}

/** The mark of a vacant storefront that has not been simulated, as on the map. */
export function OpenSquare({ size = 15 }: { size?: number }) {
  return (
    <svg
      viewBox="-7.5 -7.5 15 15"
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M-4.4 -4.4H4.4V4.4H-4.4Z"
        fill="var(--paper-raised)"
        stroke="var(--signal)"
        strokeWidth={2}
      />
    </svg>
  );
}
