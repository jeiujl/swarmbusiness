"use client";

import type { RefObject } from "react";
import { CATEGORIES, SEGMENTS, SIZE_TIER_LABELS, USES, VIABILITY_LABELS } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useDataStore, useUiStore } from "@/lib/state";
import { METRICS, metricTitle, type Choropleth } from "./choropleth";
import { useHoverStore, type HoverTarget } from "./hover-store";
import { useRunPhase } from "./run-store";

const GAP = 16;

/** Puts the tooltip beside the pointer, on whichever side has room. */
export function placeTooltip(element: HTMLElement, x: number, y: number) {
  const { offsetWidth: width, offsetHeight: height, offsetParent } = element;
  const room = offsetParent ?? document.documentElement;
  const left = x + GAP + width > room.clientWidth ? x - GAP - width : x + GAP;
  const top = Math.min(room.clientHeight - height - 4, Math.max(4, y - height / 2));
  element.style.transform = `translate(${Math.max(4, left).toFixed(0)}px, ${top.toFixed(0)}px)`;
}

/** Name and headline figure of whatever is under the pointer. The panels hold the same facts. */
export function MapTooltip({
  model,
  choropleth,
  box,
}: {
  model: CityModel;
  choropleth: Choropleth;
  box: RefObject<HTMLDivElement | null>;
}) {
  const target = useHoverStore((state) => (state.onMap ? state.target : null));
  /* The panel already names whatever is selected. */
  const known = useUiStore((state) =>
    target?.kind === "vacancy"
      ? state.vacancyId === target.id
      : target?.kind === "neighborhood" && state.neighborhoodId === target.id,
  );
  return (
    <div
      ref={box}
      aria-hidden="true"
      data-open={target && !known ? "true" : "false"}
      className="pointer-events-none absolute top-0 left-0 z-10 max-w-60 rounded-sm border border-rule-strong bg-raised px-2.5 py-1.5 opacity-0 shadow-lift transition-opacity duration-100 data-[open=true]:opacity-100"
    >
      {target ? <TooltipBody model={model} choropleth={choropleth} target={target} /> : null}
    </div>
  );
}

function TooltipBody({
  model,
  choropleth,
  target,
}: {
  model: CityModel;
  choropleth: Choropleth;
  target: HoverTarget;
}) {
  const phase = useRunPhase();
  const simulation = useDataStore((state) =>
    target.kind === "vacancy" ? state.batch.simulations[target.id] : undefined,
  );
  if (target.kind === "neighborhood") {
    const area = model.neighborhoodById.get(target.id);
    if (!area) return null;
    const { metric, category, full } = choropleth;
    const value = METRICS[metric].value(model, target.id, category);
    return (
      <>
        <p className="font-serif text-lead font-semibold">{area.name}</p>
        <Row label={metricTitle(metric, category)} value={METRICS[metric].format(value)} />
        {category !== "all" && full.includes(target.id) ? (
          <p className="text-caption text-ink-2">Already has enough shops</p>
        ) : null}
      </>
    );
  }
  if (target.kind === "vacancy") {
    const vacancy = model.vacancyById.get(target.id);
    if (!vacancy) return null;
    const winner = simulation?.uses.find((use) => use.use === simulation.winner);
    return (
      <>
        <p className="font-serif text-lead font-semibold">{vacancy.address}</p>
        <p className="text-caption text-ink-2">
          Vacant storefront, <span className="figure">{format.sqft(vacancy.sqft)}</span>
        </p>
        {simulation && phase === "shown" ? (
          <p className="text-caption">
            {winner
              ? `${USES[winner.use].label}: ${VIABILITY_LABELS[winner.viability].toLowerCase()}`
              : "Nothing works at the asking rent"}
          </p>
        ) : null}
      </>
    );
  }
  const business = model.businessById.get(target.id);
  if (!business) return null;
  const kind = business.segment
    ? SEGMENTS[business.segment].label
    : CATEGORIES[business.category].label;
  return (
    <>
      <p className="text-body font-medium">{business.name}</p>
      <p className="text-caption text-ink-2">
        {kind}, {SIZE_TIER_LABELS[business.sizeTier].toLowerCase()}
      </p>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-baseline justify-between gap-4 text-caption text-ink-2">
      {label}
      <span className="figure text-body font-medium text-ink">{value}</span>
    </p>
  );
}
