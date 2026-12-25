"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import { PLOT } from "@/components/charts/plot";
import { cn } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useDataStore, useUiStore } from "@/lib/state";
import type { MapPoint } from "@/lib/types";
import { AreaLayer, AreaOutlines } from "./area-layer";
import { BusinessLayer } from "./business-layer";
import type { Insets, Point } from "./camera";
import { CameraGroup } from "./camera-group";
import { buildChoropleth, describeChoropleth } from "./choropleth";
import { EdgeReferences } from "./edge-references";
import { Catchment, Rivals } from "./focus-layer";
import { useHoverStore, type HoverTarget } from "./hover-store";
import { LabelLayer } from "./label-layer";
import { Grid, Land, Streets } from "./linework";
import { MapContext } from "./map-context";
import { MapTooltip, placeTooltip } from "./map-tooltip";
import { PinnedGroup } from "./pins";
import { nearestVacancy, placedVacancies } from "./placed-vacancies";
import { indexPoints } from "./point-index";
import { resultKind, useRunPhase, useRunStore } from "./run-store";
import { shapesOf } from "./shapes";
import { sheetOf } from "./sheet";
import { useStorefrontFocus } from "./storefront-focus";
import { StorefrontFocus, StorefrontLayer } from "./storefront-layer";
import { SweepLine } from "./sweep-line";
import { PhoneMapControls, TitleBlock } from "./title-block";
import { useBasemap } from "./use-basemap";
import { useMapCamera } from "./use-map-camera";
import { moveWithKey, useMapGestures } from "./use-map-gestures";
import { EdgeFade, Water } from "./water";

/** Distance in pixels at which a mark still counts as hit. */
const REACH = { mouse: 13, touch: 24, business: 9 };

/** The drafted map sheet with everything you can point at. */
export function CityMap({
  model,
  insets = {},
}: {
  model: CityModel;
  /** Parts of the map that something else covers, such as the bottom sheet on a phone. */
  insets?: Partial<Insets>;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const tooltip = useRef<HTMLDivElement>(null);
  const titleBlock = useRef<HTMLElement>(null);
  const layers = useBasemap();
  const metric = useUiStore((state) => state.metric);
  const metricCategory = useUiStore((state) => state.metricCategory);
  const visible = useUiStore((state) => state.layers);
  const visibleCategories = useUiStore((state) => state.visibleCategories);
  const phase = useRunPhase();
  const filter = useRunStore((state) => state.filter);
  const focus = useStorefrontFocus(model);
  const { controller, afterClick } = useMapCamera(surface, titleBlock, model, focus, insets);

  const shapes = shapesOf(model);
  const sheet = useMemo(() => sheetOf(model), [model]);
  const choropleth = useMemo(
    () => buildChoropleth(model, metric, metricCategory),
    [model, metric, metricCategory],
  );
  const businesses = useMemo(() => {
    const items = visible.businesses
      ? model.placed.filter(({ business }) => visibleCategories.includes(business.category))
      : [];
    return { items, index: indexPoints(items.map(({ u, v }): MapPoint => [u, v])) };
  }, [model, visible.businesses, visibleCategories]);

  const resultsShown = phase === "sweeping" || phase === "shown";
  const simulations = useDataStore((state) => state.batch.simulations);
  const vacancies = useMemo(() => {
    if (!visible.vacancies) return [];
    const { list } = placedVacancies(model);
    return resultsShown && filter
      ? list.filter(({ vacancy }) => resultKind(simulations[vacancy.id]) === filter)
      : list;
  }, [model, visible.vacancies, resultsShown, filter, simulations]);

  function toMap({ x, y }: Point): MapPoint {
    const camera = controller.camera();
    return [(x - camera.x) / camera.scale, (y - camera.y) / camera.scale];
  }

  function targetAt(at: Point, event: MouseEvent, reach: number): HoverTarget | null {
    const { scale } = controller.camera();
    const point = toMap(at);
    const storefront = nearestVacancy(vacancies, point, reach / scale);
    if (storefront) return { kind: "vacancy", id: storefront.vacancy.id };
    const shop = businesses.items[businesses.index.nearest(point, REACH.business / scale)];
    if (shop) return { kind: "business", id: shop.business.id };
    const area = (event.target as Element).closest("[data-neighborhood-id]");
    return area ? { kind: "neighborhood", id: area.getAttribute("data-neighborhood-id")! } : null;
  }

  const setTarget = useHoverStore((state) => state.setTarget);
  useMapGestures(surface, controller, {
    onTap: (at, event) => {
      const touch = (event as PointerEvent).pointerType === "touch";
      const target = targetAt(at, event, touch ? REACH.touch : REACH.mouse);
      const { selectVacancy, selectNeighborhood } = useUiStore.getState();
      afterClick();
      if (target?.kind === "vacancy") {
        selectVacancy(target.id, model.vacancyById.get(target.id)?.neighborhoodId);
      } else if (target?.kind === "neighborhood") {
        selectNeighborhood(target.id);
      } else if (target?.kind !== "business") {
        stepBack();
      }
    },
    onHover: (at, event) => {
      const target = at && targetAt(at, event, REACH.mouse);
      setTarget(target, true);
      surface.current!.style.cursor = target?.kind === "business" ? "default" : "";
      if (at && target) placeTooltip(tooltip.current!, at.x, at.y);
    },
  });

  function onKeyDown(event: KeyboardEvent) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Escape" && stepBack()) event.preventDefault();
    else moveWithKey(event, controller);
  }

  const subject = focus
    ? `Catchment of ${focus.vacancy.address}`
    : resultsShown
      ? "Best business type, by storefront"
      : `${choropleth.title}, by neighborhood`;

  const description = focus || resultsShown ? subject : describeChoropleth(model, choropleth);

  return (
    <MapContext value={controller}>
      <div className="absolute inset-0 bg-paper [--margin:18px] max-md:[--margin:0px]">
        <EdgeReferences sheet={sheet} />
        <div className="absolute inset-(--margin) overflow-hidden border border-ink max-md:border-0">
          <div
            ref={surface}
            role="application"
            aria-roledescription="map"
            aria-label={`Map of ${model.dataset.city}: ${format.plural(model.dataset.neighborhoods.length, "neighborhood")} and ${format.plural(model.dataset.vacancies.length, "vacant storefront")}. Arrow keys move the map, plus and minus zoom, 0 shows the whole city, Escape goes back one step. Use the search and the ranked lists to select without a pointer.`}
            tabIndex={0}
            onKeyDown={onKeyDown}
            className="absolute inset-0 cursor-grab touch-none select-none focus-visible:-outline-offset-4 data-[dragging=true]:cursor-grabbing"
          >
            <svg
              className={cn("absolute inset-0 size-full", PLOT)}
              role="img"
              aria-label={description}
            >
              <CameraGroup>
                {layers ? <Land layers={layers} /> : null}
                <AreaLayer
                  shapes={shapes}
                  choropleth={choropleth}
                  quiet={resultsShown || focus !== null}
                />
                {layers ? (
                  <>
                    <Streets layers={layers} visible={visible} />
                    <EdgeFade layers={layers} />
                  </>
                ) : null}
                <AreaOutlines shapes={shapes} />
                {layers ? <Water layers={layers} /> : null}
                <Grid sheet={sheet} />
                {focus ? <Catchment focus={focus} /> : null}
                {visible.businesses && !focus ? (
                  <BusinessLayer model={model} categories={visibleCategories} />
                ) : null}
              </CameraGroup>
              <PinnedGroup>
                {focus ? <Rivals focus={focus} /> : null}
                {visible.vacancies ? <StorefrontLayer model={model} /> : null}
                <LabelLayer model={model} layers={layers} transit={visible.transit} focus={focus} />
                <StorefrontFocus model={model} />
              </PinnedGroup>
              <CameraGroup>
                <SweepLine model={model} sheet={sheet} />
              </CameraGroup>
            </svg>
          </div>
          <MapTooltip model={model} choropleth={choropleth} box={tooltip} />
          <TitleBlock ref={titleBlock} model={model} subject={subject} />
          <PhoneMapControls bottom={insets.bottom ?? 0} />
        </div>
      </div>
    </MapContext>
  );
}

/** Storefront, then its neighborhood, then nothing. Returns false when nothing was selected. */
function stepBack(): boolean {
  const { vacancyId, neighborhoodId, selectNeighborhood } = useUiStore.getState();
  if (!vacancyId && !neighborhoodId) return false;
  selectNeighborhood(vacancyId ? neighborhoodId : null);
  return true;
}
