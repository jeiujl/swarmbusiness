"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { CityModel } from "@/lib/engine";
import { useUiStore, type MapView } from "@/lib/state";
import { NO_INSETS, type Insets, type Stage } from "./camera";
import type { Bounds } from "./drawing";
import { createMapController, type Aim, type MapController } from "./map-controller";
import { shapesOf } from "./shapes";
import { sheetOf } from "./sheet";
import type { StorefrontFocusData } from "./storefront-focus";

/** A first click waits this long for a second one before the map moves. */
const DOUBLE_CLICK_MS = 200;

const aroundPoint = ([u, v]: readonly [number, number], radius: number): Bounds => [
  u - radius,
  v - radius,
  u + radius,
  v + radius,
];

/** Views this map saved itself, so that it does not answer its own changes. */
const ownViews = new WeakSet<MapView>();

function createStoredCamera(): MapController {
  return createMapController((view) => {
    if (view) ownViews.add(view);
    useUiStore.getState().setView(view);
  });
}

/** Glides along when something else changes the view, such as the citywide run or a shared link. */
function followStoredView(controller: MapController) {
  return useUiStore.subscribe(({ view }, before) => {
    if (view !== before.view && !(view && ownViews.has(view))) controller.show(view);
  });
}

/** Creates the camera, keeps it matched to the size of the map and moves it to what is selected. */
export function useMapCamera(
  surface: RefObject<HTMLElement | null>,
  titleBlock: RefObject<HTMLElement | null>,
  model: CityModel,
  focus: StorefrontFocusData | null,
  insets: Partial<Insets>,
): { controller: MapController; afterClick: () => void } {
  const [controller] = useState(createStoredCamera);
  const neighborhoodId = useUiStore((state) => state.neighborhoodId);
  const vacancyId = useUiStore((state) => state.vacancyId);

  const selectionAim = useEffectEvent((): Aim | null => {
    if (focus) {
      const bounds = aroundPoint(focus.at, focus.limit.radius);
      return { kind: "fit", bounds, margin: 0.04, round: true };
    }
    const area = neighborhoodId ? shapesOf(model).byId.get(neighborhoodId) : undefined;
    return area ? { kind: "fit", bounds: area.bounds, margin: 0.13, maxScale: 8 } : null;
  });

  const { top = 0, right = 0, bottom = 0, left = 0 } = insets;
  const measure = useEffectEvent((): Stage | null => {
    const { clientWidth: width, clientHeight: height } = surface.current!;
    /* A page that was navigated away from stays mounted without a size. */
    if (width === 0 || height === 0) return null;
    const { city, bounds } = sheetOf(model);
    return {
      size: { width, height },
      insets: { ...NO_INSETS, top, right, bottom, left },
      city,
      sheet: bounds,
      corner: {
        width: titleBlock.current?.offsetWidth ?? 0,
        height: titleBlock.current?.offsetHeight ?? 0,
      },
      southEast: shapesOf(model).southEast,
    };
  });

  const openModel = useRef<CityModel | null>(null);
  const sync = useEffectEvent(() => {
    const stage = measure();
    if (!stage) return;
    if (openModel.current === model) {
      controller.resize(stage);
      return;
    }
    /* A saved view belongs to the dataset it was saved with. */
    const view = openModel.current ? null : useUiStore.getState().view;
    openModel.current = model;
    controller.open(stage, view, selectionAim() ?? undefined);
  });

  useLayoutEffect(() => {
    sync();
    const observer = new ResizeObserver(() => sync());
    observer.observe(surface.current!);
    return () => observer.disconnect();
  }, [surface, model, top, right, bottom, left]);

  const selection = vacancyId ? `v ${vacancyId}` : `n ${neighborhoodId}`;
  const lastSelection = useRef(selection);
  useEffect(() => {
    if (lastSelection.current === selection) return;
    lastSelection.current = selection;
    const aim = selectionAim();
    if (aim) controller.look(aim);
  }, [selection, controller]);

  useEffect(() => followStoredView(controller), [controller]);

  return { controller, afterClick: () => controller.delayLook(DOUBLE_CLICK_MS) };
}
