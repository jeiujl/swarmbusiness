"use client";

import { Maximize, Minus, Plus } from "lucide-react";
import { useRef, type Ref } from "react";
import { cn, IconButton } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { datasetNotice } from "@/lib/report/notice";
import { useCameraFrame, useMapController } from "./map-context";
import { NorthArrow } from "./north-arrow";
import { scaleBar } from "./scale-bar";
import { isToronto } from "./sheet";

const ZOOM_STEP = 1.7;
const BAR_ROOM = 112;

export const SHEET_CREDIT =
  "Contains information licensed under the Open Government Licence – Toronto";

/** The corner block of the sheet: what it shows, its scale, which way is north and where it comes from. */
export function TitleBlock({
  model,
  subject,
  ref,
}: {
  model: CityModel;
  subject: string;
  ref?: Ref<HTMLElement>;
}) {
  return (
    <section
      ref={ref}
      aria-label="About this map"
      className="absolute right-0 bottom-0 w-79 border-t border-l border-ink bg-paper max-lg:w-70 max-md:hidden low:hidden"
    >
      <div className="flex">
        <div className="min-w-0 flex-1 px-3 pt-2 pb-2.5">
          <h2 className="text-heading">{model.dataset.city}</h2>
          <p className="text-caption text-ink-2">{subject}</p>
        </div>
        <div className="flex w-14 items-center justify-center border-l border-rule-strong">
          <svg viewBox="-22 -26 44 52" width={44} height={52} role="img" aria-label="North arrow">
            <NorthArrow rotationDeg={model.projection.rotationDeg} size={40} />
          </svg>
        </div>
      </div>
      <div className="flex h-10 items-center justify-between border-t border-rule-strong pr-1.5 pl-3">
        <ScaleRule />
        <ZoomControls />
      </div>
      <div className="border-t border-rule-strong px-3 py-1.5 text-micro text-ink-2">
        <SheetSource model={model} />
      </div>
    </section>
  );
}

/** The dataset notice and, for the drawn Toronto sheet, the license of its open data. */
export function SheetSource({ model }: { model: CityModel }) {
  return (
    <>
      <p>{datasetNotice(model.dataset.source)}</p>
      {isToronto(model) ? <p>{SHEET_CREDIT}</p> : null}
    </>
  );
}

/** Zoom and scale where the title block has no room. They sit just above whatever covers the map. */
export function PhoneMapControls({ bottom }: { bottom: number }) {
  return (
    <div
      className="pointer-events-none absolute inset-x-2 flex items-end justify-between transition-[bottom] duration-250 ease-out md:not-low:hidden"
      style={{ bottom: bottom + 10 }}
    >
      <div className="rounded-sm bg-paper/85 px-2 py-1">
        <ScaleRule />
      </div>
      <ZoomControls className="pointer-events-auto flex-col-reverse divide-y divide-y-reverse rounded-sm border border-rule-strong bg-raised shadow-lift [&>button]:size-11" />
    </div>
  );
}

/** A scale bar in two halves. Its length and its distance follow the zoom. */
function ScaleRule() {
  const bar = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useCameraFrame(({ scale }) => {
    const { meters, width } = scaleBar(scale, BAR_ROOM);
    bar.current!.style.width = `${width.toFixed(1)}px`;
    const label = format.mapDistance(meters);
    if (text.current!.textContent !== label) text.current!.textContent = label;
  });
  return (
    <div className="flex items-center gap-2">
      <div ref={bar} className="flex h-1.75 border border-ink">
        <div className="w-1/2 bg-ink forced-colors:bg-[CanvasText]" />
      </div>
      <span ref={text} className="figure text-micro whitespace-nowrap" />
    </div>
  );
}

export function ZoomControls({ className }: { className?: string }) {
  const controller = useMapController();
  return (
    <div role="group" aria-label="Zoom" className={cn("flex", className)}>
      <IconButton label="Zoom out" size="sm" onClick={() => controller.zoomBy(1 / ZOOM_STEP)}>
        <Minus size={15} aria-hidden="true" />
      </IconButton>
      <IconButton label="Zoom in" size="sm" onClick={() => controller.zoomBy(ZOOM_STEP)}>
        <Plus size={15} aria-hidden="true" />
      </IconButton>
      <IconButton
        label="Show the whole city"
        size="sm"
        onClick={() => controller.look({ kind: "city" })}
      >
        <Maximize size={14} aria-hidden="true" />
      </IconButton>
    </div>
  );
}
