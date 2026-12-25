"use client";

import { memo } from "react";
import { cn } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { useDataStore, useUiStore } from "@/lib/state";
import { useHoverStore } from "./hover-store";
import { placedVacancies, type PlacedVacancy } from "./placed-vacancies";
import { resultKind, sweepShare, SWEEP_MS, useRunPhase, useRunStore } from "./run-store";
import { OPEN_SQUARE, resultOf, StorefrontMark, type StorefrontResult } from "./storefront-mark";

/** Every vacant storefront. The mark is drawn small, but the pointer finds it from 12 px away. */
export const StorefrontLayer = memo(function StorefrontLayer({ model }: { model: CityModel }) {
  const phase = useRunPhase();
  const filter = useRunStore((state) => state.filter);
  const results = useDataStore((state) =>
    state.batch.status === "done" ? state.batch.simulations : null,
  );
  const shown = phase === "idle" || phase === "computing" ? null : results;
  const sweeping = phase === "sweeping";
  const selectedId = useUiStore((state) => state.vacancyId);
  return (
    <g
      className={cn("transition-opacity duration-150", selectedId && "opacity-45")}
      style={{ "--sweep": `${SWEEP_MS}ms` } as React.CSSProperties}
    >
      {placedVacancies(model).list.map(({ vacancy: { id }, at }) => {
        const simulation = shown?.[id];
        const hidden = filter !== null && simulation && resultKind(simulation) !== filter;
        return (
          <g
            key={id}
            data-vacancy-id={id}
            className={cn("cursor-pointer transition-opacity duration-150", hidden && "opacity-15")}
            style={markPosition(at)}
          >
            <circle r={12} fill="none" pointerEvents="none" />
            <g className="map-mark">
              {sweeping ? (
                <g
                  className="sweep-out"
                  style={{ "--at": sweepShare(model, at[0]) } as React.CSSProperties}
                >
                  <StorefrontMark />
                </g>
              ) : null}
              <g
                key={sweeping ? "arriving" : "still"}
                className={sweeping ? "sweep-in" : undefined}
                style={
                  sweeping
                    ? ({ "--at": sweepShare(model, at[0]) } as React.CSSProperties)
                    : undefined
                }
              >
                <StorefrontMark result={simulation && resultOf(simulation)} />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
});

/** Keeps a mark the same size on screen at every zoom. `--unit` is one pixel in map units. */
export function markPosition([u, v]: readonly [number, number]): React.CSSProperties {
  return { transform: `translate(${u.toFixed(2)}px, ${v.toFixed(2)}px) scale(var(--unit))` };
}

/** The storefront under the pointer and the selected one, drawn again above all the others. */
export function StorefrontFocus({ model }: { model: CityModel }) {
  const phase = useRunPhase();
  const results = useDataStore((state) =>
    state.batch.status === "done" ? state.batch.simulations : null,
  );
  const resultFor = (id: string) =>
    phase === "shown" && results ? resultOf(results[id]) : undefined;
  const selectedId = useUiStore((state) => state.vacancyId);
  const hoveredId = useHoverStore((state) =>
    state.target?.kind === "vacancy" ? state.target.id : null,
  );
  const { byId } = placedVacancies(model);
  const hovered = hoveredId && hoveredId !== selectedId ? byId.get(hoveredId) : undefined;
  const selected = selectedId ? byId.get(selectedId) : undefined;
  return (
    <g pointerEvents="none">
      {hovered ? <Emphasis item={hovered} result={resultFor(hovered.vacancy.id)} /> : null}
      {selected ? (
        <Emphasis item={selected} result={resultFor(selected.vacancy.id)} selected />
      ) : null}
    </g>
  );
}

function Emphasis({
  item,
  result,
  selected = false,
}: {
  item: PlacedVacancy;
  result?: StorefrontResult;
  selected?: boolean;
}) {
  return (
    <g style={markPosition(item.at)}>
      <circle
        r={selected ? 13 : 11}
        fill="var(--paper-raised)"
        stroke="var(--ink)"
        strokeWidth={selected ? 2.2 : 1.4}
      />
      <g transform={`scale(${selected ? 1.35 : 1.2})`}>
        {result || !selected ? (
          <StorefrontMark result={result} />
        ) : (
          <path d={OPEN_SQUARE} fill="var(--signal)" stroke="var(--signal)" strokeWidth={1.8} />
        )}
      </g>
    </g>
  );
}
