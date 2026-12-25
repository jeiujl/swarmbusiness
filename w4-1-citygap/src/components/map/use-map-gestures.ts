"use client";

import { useEffect, useEffectEvent, type KeyboardEvent, type RefObject } from "react";
import { zoomAt, type Camera, type Point } from "./camera";
import type { MapController } from "./map-controller";

interface Handlers {
  /** A click or tap that was not part of a drag. Position is relative to the map. */
  onTap: (at: Point, event: MouseEvent) => void;
  /** The pointer moved without holding the map, or left it (null). */
  onHover: (at: Point | null, event: PointerEvent) => void;
}

type Gesture =
  | { kind: "press"; id: number; from: Point; camera: Camera }
  | { kind: "drag"; id: number; from: Point; camera: Camera; trail: (Point & { time: number })[] }
  | { kind: "pinch"; spread: number; middle: Point; camera: Camera };

/** Safari reports trackpad pinches with events of its own. */
interface SafariGestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

/** A press becomes a drag after this many pixels. Fingers wobble more than mice. */
const DRAG_THRESHOLD = { mouse: 4, touch: 9 };
const WHEEL_ZOOM = 0.0016;
const PINCH_ZOOM = 0.011;
const LINE_HEIGHT = 18;
const STEP_ZOOM = 1.7;
const STEP_PAN = 90;

/** Wheel, trackpad, mouse and touch on the map. Moves the camera without rendering React. */
export function useMapGestures(
  surface: RefObject<HTMLElement | null>,
  controller: MapController,
  handlers: Handlers,
) {
  const onTap = useEffectEvent(handlers.onTap);
  const onHover = useEffectEvent(handlers.onHover);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const pointers = new Map<number, Point>();
    let gesture: Gesture | null = null;
    let swallowClick = false;

    const local = (event: { clientX: number; clientY: number }): Point => {
      const box = element.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    function startPinch() {
      const [a, b] = [...pointers.values()];
      controller.hold();
      gesture = {
        kind: "pinch",
        spread: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        camera: controller.camera(),
      };
    }

    function startDrag(id: number, from: Point) {
      controller.hold();
      element!.setPointerCapture(id);
      element!.dataset.dragging = "true";
      gesture = { kind: "drag", id, from, camera: controller.camera(), trail: [] };
    }

    function down(event: PointerEvent) {
      if (event.button !== 0) return;
      const at = local(event);
      pointers.set(event.pointerId, at);
      swallowClick = false;
      if (pointers.size === 2) {
        for (const id of pointers.keys()) element!.setPointerCapture(id);
        startPinch();
      } else if (pointers.size === 1) {
        gesture = { kind: "press", id: event.pointerId, from: at, camera: controller.camera() };
      }
    }

    function move(event: PointerEvent) {
      const at = local(event);
      if (!pointers.has(event.pointerId)) {
        if (event.pointerType !== "touch") onHover(at, event);
        return;
      }
      pointers.set(event.pointerId, at);
      if (gesture?.kind === "press") {
        const limit = event.pointerType === "touch" ? DRAG_THRESHOLD.touch : DRAG_THRESHOLD.mouse;
        if (Math.hypot(at.x - gesture.from.x, at.y - gesture.from.y) < limit) return;
        onHover(null, event);
        startDrag(gesture.id, gesture.from);
      }
      if (gesture?.kind === "drag" && gesture.id === event.pointerId) {
        const { camera, from, trail } = gesture;
        controller.move({
          scale: camera.scale,
          x: camera.x + at.x - from.x,
          y: camera.y + at.y - from.y,
        });
        trail.push({ ...at, time: event.timeStamp });
        if (trail.length > 6) trail.shift();
      } else if (gesture?.kind === "pinch" && pointers.size >= 2) {
        const stage = controller.stage();
        if (!stage) return;
        const [a, b] = [...pointers.values()];
        const { spread, middle, camera } = gesture;
        const now = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const factor = Math.hypot(a.x - b.x, a.y - b.y) / spread;
        const moved = { ...camera, x: camera.x + now.x - middle.x, y: camera.y + now.y - middle.y };
        controller.move(zoomAt(moved, factor, now, stage));
      }
    }

    function up(event: PointerEvent) {
      if (!pointers.delete(event.pointerId)) return;
      const finished = gesture;
      if (finished?.kind === "pinch") {
        swallowClick = true;
        const [rest] = pointers;
        if (rest) startDrag(rest[0], rest[1]);
        else end();
      } else if (finished?.kind === "drag" && finished.id === event.pointerId) {
        swallowClick = true;
        end(event.type === "pointerup" ? velocity(finished.trail, event.timeStamp) : undefined);
      } else {
        gesture = null;
      }
    }

    function end(speed?: Point) {
      gesture = null;
      delete element!.dataset.dragging;
      controller.release(speed);
    }

    function click(event: MouseEvent) {
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      /* The second click of a double click already belongs to the zoom. */
      if (event.detail <= 1) onTap(local(event), event);
    }

    function doubleClick(event: MouseEvent) {
      event.preventDefault();
      controller.zoomBy(event.shiftKey ? 0.5 : 2, local(event));
    }

    function wheel(event: WheelEvent) {
      event.preventDefault();
      if (gesture) return;
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LINE_HEIGHT : 1;
      const delta = Math.max(-240, Math.min(240, event.deltaY * lines));
      const factor = Math.exp(-delta * (event.ctrlKey ? PINCH_ZOOM : WHEEL_ZOOM));
      controller.wheel(factor, local(event));
    }

    let safariScale = 1;
    function safariStart(event: Event) {
      event.preventDefault();
      safariScale = 1;
    }
    function safariChange(event: Event) {
      event.preventDefault();
      if (pointers.size > 0) return;
      const { scale, clientX, clientY } = event as SafariGestureEvent;
      controller.wheel(scale / safariScale, local({ clientX, clientY }));
      safariScale = scale;
    }

    const leave = (event: PointerEvent) => onHover(null, event);
    const listeners: [string, (event: never) => void, AddEventListenerOptions?][] = [
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerup", up],
      ["pointercancel", up],
      ["pointerleave", leave],
      ["click", click],
      ["dblclick", doubleClick],
      ["wheel", wheel, { passive: false }],
      ["gesturestart", safariStart, { passive: false }],
      ["gesturechange", safariChange, { passive: false }],
    ];
    for (const [type, listener, options] of listeners) {
      element.addEventListener(type, listener as EventListener, options);
    }
    return () => {
      for (const [type, listener] of listeners) {
        element.removeEventListener(type, listener as EventListener);
      }
      delete element.dataset.dragging;
      controller.dispose();
    };
  }, [surface, controller]);
}

/** Speed at the moment of letting go, from the last tenth of a second. */
function velocity(trail: (Point & { time: number })[], now: number): Point {
  const recent = trail.filter((point) => now - point.time < 100);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (!first || last.time - first.time < 8) return { x: 0, y: 0 };
  const elapsed = last.time - first.time;
  return { x: (last.x - first.x) / elapsed, y: (last.y - first.y) / elapsed };
}

/** Arrow keys move, plus and minus zoom, 0 shows the whole city. Returns true when the key was used. */
export function moveWithKey(event: KeyboardEvent, controller: MapController): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  const pan = event.shiftKey ? STEP_PAN * 3 : STEP_PAN;
  const moves: Record<string, () => void> = {
    ArrowLeft: () => controller.panBy(pan, 0),
    ArrowRight: () => controller.panBy(-pan, 0),
    ArrowUp: () => controller.panBy(0, pan),
    ArrowDown: () => controller.panBy(0, -pan),
    "+": () => controller.zoomBy(STEP_ZOOM),
    "=": () => controller.zoomBy(STEP_ZOOM),
    "-": () => controller.zoomBy(1 / STEP_ZOOM),
    _: () => controller.zoomBy(1 / STEP_ZOOM),
    "0": () => controller.look({ kind: "city" }),
  };
  const act = moves[event.key];
  if (!act) return false;
  event.preventDefault();
  act();
  return true;
}
