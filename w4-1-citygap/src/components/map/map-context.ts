"use client";

import { createContext, useContext, useEffectEvent, useLayoutEffect } from "react";
import type { CameraListener, MapController } from "./map-controller";

export const MapContext = createContext<MapController | null>(null);

export function useMapController(): MapController {
  const controller = useContext(MapContext);
  if (!controller) throw new Error("This component has to be inside CityMap.");
  return controller;
}

/**
 * Runs on every frame the map moves, and once when the component appears. Change elements through
 * refs in here: setting React state on every frame would make the map stutter.
 */
export function useCameraFrame(listener: CameraListener) {
  const controller = useMapController();
  const onFrame = useEffectEvent(listener);
  useLayoutEffect(
    () => controller.subscribe((camera, stage) => onFrame(camera, stage)),
    [controller],
  );
}
