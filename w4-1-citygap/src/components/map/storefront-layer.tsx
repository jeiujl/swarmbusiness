"use client";

import { memo } from "react";
import { cn } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { useDataStore, useUiStore } from "@/lib/state";
import { useHoverStore } from "./hover-store";
import { Pin } from "./pins";
import { placedVacancies, type PlacedVacancy } from "./placed-vacancies";
import { resultKind, sweepShare, SWEEP_MS, useRunPhase, useRunStore } from "./run-store";
import { markScale } from "./sizes";
import { OPEN_SQUARE, resultOf, StorefrontMark, type StorefrontResult } from "./storefront-mark";

/** Radius of the area around a mark, so that it is 24 px across where marks are smallest. */
const TARGET = 15;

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
          <Pin
            key={id}
            at={at}
            sizeAt={markScale}
            data-vacancy-id={id}
            className={cn("cursor-pointer transition-opacity duration-150", hidden && "opacity-15")}
          >
            <circle r={TARGET} fill="none" pointerEvents="none" />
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
                sweeping ? ({ "--at": sweepShare(model, at[0]) } as React.CSSProperties) : undefined
              }
            >
              <StorefrontMark result={simulation && resultOf(simulation)} />
            </g>
          </Pin>
        );
      })}
    </g>
  );
});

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
    <Pin at={item.at}>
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
    </Pin>
  );
}
