"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type SVGProps,
} from "react";
import type { MapPoint } from "@/lib/types";
import type { Camera, Stage } from "./camera";
import { useCameraFrame, useMapController } from "./map-context";

/** A pin that is no longer shown keeps moving with the map until it has faded out. */
const FADE_MS = 160;
/** Where pins wait that are outside the view, farther away than the map ever moves. */
const OFF_THE_SHEET = "translate(-1000000px, 0px)";

interface PlacedPin {
  element: SVGGElement;
  u: number;
  v: number;
  from: number;
  reach: number;
  sizeAt: (scale: number) => number;
  /** What was last written to the element. */
  shown: boolean | null;
  transform: string;
  goneAt: number;
}

const PinContext = createContext<Set<PlacedPin> | null>(null);

const sameSize = () => 1;

/** Touches only the pins in view: restyling all of them would take most of a frame. */
function place(pin: PlacedPin, { scale, x, y }: Camera, { size }: Stage, now: number) {
  const { element, reach } = pin;
  const shown = scale >= pin.from;
  if (shown !== pin.shown) {
    pin.goneAt = pin.shown ? now + FADE_MS : now;
    pin.shown = shown;
    element.dataset.shown = String(shown);
  }
  if (!shown && now >= pin.goneAt) return;
  const left = pin.u * scale;
  const top = pin.v * scale;
  const inView =
    left + x > -reach &&
    left + x < size.width + reach &&
    top + y > -reach &&
    top + y < size.height + reach;
  const transform = inView
    ? `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) scale(${pin.sizeAt(scale)})`
    : OFF_THE_SHEET;
  if (transform !== pin.transform) {
    pin.transform = transform;
    element.style.transform = transform;
  }
}

/** Moves with the map without growing. What stands on a place in here is a `Pin`. */
export function PinnedGroup({ children }: { children: ReactNode }) {
  const group = useRef<SVGGElement>(null);
  const [pins] = useState(() => new Set<PlacedPin>());
  useCameraFrame((camera, stage) => {
    group.current!.setAttribute("transform", `translate(${camera.x} ${camera.y})`);
    const now = performance.now();
    for (const pin of pins) place(pin, camera, stage, now);
  });
  return (
    <PinContext value={pins}>
      <g ref={group}>{children}</g>
    </PinContext>
  );
}

/** Stands on one place of the map and keeps its size on screen. */
export function Pin({
  at: [u, v],
  from = 0,
  reach = 20,
  sizeAt = sameSize,
  children,
  ...props
}: {
  at: MapPoint;
  /** Shown at this scale, in pixels per map unit, and closer. */
  from?: number;
  /** How far it extends from its place, in pixels. */
  reach?: number;
  /** Its size at each scale. 1 is the size it is drawn at. */
  sizeAt?: (scale: number) => number;
  children: ReactNode;
} & Omit<SVGProps<SVGGElement>, "from">) {
  const element = useRef<SVGGElement>(null);
  const pins = useContext(PinContext);
  const controller = useMapController();
  useLayoutEffect(() => {
    if (!pins) throw new Error("A Pin has to be inside a PinnedGroup.");
    const pin: PlacedPin = {
      element: element.current!,
      u,
      v,
      from,
      reach,
      sizeAt,
      shown: null,
      transform: "",
      goneAt: 0,
    };
    pins.add(pin);
    const stage = controller.stage();
    if (stage) place(pin, controller.camera(), stage, performance.now());
    return () => {
      pins.delete(pin);
    };
  }, [pins, controller, u, v, from, reach, sizeAt]);
  return (
    <g ref={element} {...props}>
      {children}
    </g>
  );
}
