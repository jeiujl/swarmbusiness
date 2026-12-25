import type { MapView } from "@/lib/state";
import {
  between,
  clampScale,
  ease,
  fitCamera,
  fromView,
  homeCamera,
  keepOnSheet,
  sameCamera,
  toView,
  wholeCity,
  zoomAt,
  type Camera,
  type FitOptions,
  type Point,
  type Stage,
} from "./camera";
import type { Bounds } from "./drawing";

/** What the camera keeps in view while the space around the map changes. */
export type Aim =
  { kind: "home" } | { kind: "city" } | ({ kind: "fit"; bounds: Bounds } & FitOptions);

export type CameraListener = (camera: Camera, stage: Stage) => void;

interface Timing {
  request: (callback: (now: number) => void) => number;
  cancel: (id: number) => void;
  now: () => number;
  reducedMotion: () => boolean;
}

const browser: Timing = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (id) => cancelAnimationFrame(id),
  now: () => performance.now(),
  reducedMotion: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
};

const GLIDE_MS = 350;
const STEP_MS = 180;
/** Time for the wheel to close about two thirds of the distance to where it is heading. */
const WHEEL_LAG_MS = 55;
/** Time for a thrown map to lose about two thirds of its speed. */
const COAST_MS = 160;
/** Slower than this, in pixels per millisecond, a drag simply stops. */
const COAST_FROM = 0.25;

/** Moves the camera for one frame and returns true when it has arrived. */
type Motion = (now: number) => boolean;

export type MapController = ReturnType<typeof createMapController>;

/**
 * Holds the camera outside React. Listeners redraw the sheet on every frame, and `onSettle` hears
 * about the new view once, when a movement ends. A view of null means the opening view.
 */
export function createMapController(
  onSettle: (view: MapView | null) => void,
  timing: Timing = browser,
) {
  const listeners = new Set<CameraListener>();
  let stage: Stage | null = null;
  let camera: Camera = { scale: 1, x: 0, y: 0 };
  let aim: Aim | null = { kind: "home" };
  let motion: Motion | null = null;
  /** Where the current glide or wheel movement will end. */
  let goal: Camera | null = null;
  let glideEnd = 0;
  let frame: number | null = null;
  let held = false;
  let waitUntil = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;

  function draw() {
    if (stage) for (const listener of listeners) listener(camera, stage);
  }

  function schedule() {
    frame ??= timing.request(tick);
  }

  function tick(now: number) {
    frame = null;
    const moving = motion;
    if (moving?.(now)) {
      motion = null;
      goal = null;
    }
    draw();
    if (motion) schedule();
    else if (moving) settle();
  }

  function settle() {
    if (stage) onSettle(aim?.kind === "home" ? null : toView(camera, stage));
  }

  function stop() {
    clearTimeout(waiting);
    motion = null;
    goal = null;
  }

  function place(next: Camera) {
    camera = next;
    schedule();
  }

  function glide(to: Camera, duration: number) {
    stop();
    if (timing.reducedMotion() || duration <= 0 || sameCamera(camera, to)) {
      camera = to;
      draw();
      settle();
      return;
    }
    const from = camera;
    const start = timing.now();
    goal = to;
    glideEnd = start + duration;
    motion = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      camera = between(from, to, ease(t));
      return t >= 1;
    };
    schedule();
  }

  function cameraFor(target: Aim, on: Stage): Camera {
    if (target.kind === "home") return homeCamera(on);
    if (target.kind === "city") return wholeCity(on);
    return fitCamera(on, target.bounds, target);
  }

  return {
    /** Calls the listener now and after every change. Returns the function that stops it. */
    subscribe(listener: CameraListener) {
      listeners.add(listener);
      if (stage) listener(camera, stage);
      return () => {
        listeners.delete(listener);
      };
    },

    camera: () => camera,
    stage: () => stage,

    /** Sets the first camera without movement. */
    open(on: Stage, view: MapView | null, target: Aim = { kind: "home" }) {
      stop();
      stage = on;
      aim = view ? null : target;
      camera = view ? fromView(view, on) : cameraFor(target, on);
      draw();
    },

    /** The map got a new size, or something started to cover part of it. */
    resize(on: Stage) {
      stage = on;
      if (held) return;
      if (aim) {
        const to = cameraFor(aim, on);
        const left = motion ? glideEnd - timing.now() : 0;
        if (left > 0) glide(to, left);
        else camera = to;
      } else if (!motion) {
        camera = keepOnSheet({ ...camera, scale: clampScale(camera.scale, on) }, on);
      }
      draw();
    },

    /** Glides to something and keeps it in view until the person moves the map. */
    look(target: Aim) {
      clearTimeout(waiting);
      const wait = waitUntil - timing.now();
      if (wait > 0) {
        waiting = setTimeout(() => this.look(target), wait);
        return;
      }
      aim = target;
      if (stage) glide(cameraFor(target, stage), GLIDE_MS);
    },

    /** Holds the next `look` back, so that a second click can take over from the first. */
    delayLook(ms: number) {
      waitUntil = timing.now() + ms;
    },

    /** Glides to a view that came from somewhere else than this map. */
    show(view: MapView | null) {
      if (!view) return this.look({ kind: "home" });
      aim = null;
      if (stage) glide(fromView(view, stage), GLIDE_MS);
    },

    /** Zooms one step, from a button, a key or a double click. */
    zoomBy(factor: number, at?: Point) {
      if (!stage) return;
      const { size, insets } = stage;
      const middle = {
        x: (insets.left + size.width - insets.right) / 2,
        y: (insets.top + size.height - insets.bottom) / 2,
      };
      waitUntil = 0;
      const from = goal ?? camera;
      aim = null;
      glide(zoomAt(from, factor, at ?? middle, stage), STEP_MS);
    },

    panBy(dx: number, dy: number) {
      if (!stage) return;
      const from = goal ?? camera;
      aim = null;
      glide(keepOnSheet({ ...from, x: from.x + dx, y: from.y + dy }, stage), STEP_MS);
    },

    /** Follows the wheel or a trackpad pinch, closing in on the wanted scale over a few frames. */
    wheel(factor: number, at: Point) {
      if (!stage) return;
      clearTimeout(waiting);
      aim = null;
      const on = stage;
      const wanted = clampScale((goal ?? camera).scale * factor, on);
      if (timing.reducedMotion()) {
        camera = zoomAt(camera, wanted / camera.scale, at, on);
        goal = null;
        motion = () => true;
        schedule();
        return;
      }
      goal = zoomAt(camera, wanted / camera.scale, at, on);
      let last = timing.now();
      motion = (now) => {
        const share = 1 - Math.exp(-Math.max(1, now - last) / WHEEL_LAG_MS);
        last = now;
        const near = Math.abs(Math.log(wanted / camera.scale)) < 0.002;
        camera = zoomAt(
          camera,
          near ? wanted / camera.scale : (wanted / camera.scale) ** share,
          at,
          on,
        );
        return near;
      };
      schedule();
    },

    /** A finger or the mouse has taken hold of the map. */
    hold() {
      stop();
      held = true;
      aim = null;
    },

    /** Puts the held map somewhere. */
    move(next: Camera) {
      if (stage) place(keepOnSheet(next, stage));
    },

    /** Lets go. A fast drag coasts to a stop. Velocity is in pixels per millisecond. */
    release(velocity: Point = { x: 0, y: 0 }) {
      held = false;
      if (!stage) return;
      const on = stage;
      const speed = Math.hypot(velocity.x, velocity.y);
      if (speed < COAST_FROM || timing.reducedMotion()) {
        motion = () => true;
        schedule();
        return;
      }
      const from = camera;
      const start = timing.now();
      motion = (now) => {
        const elapsed = Math.max(0, now - start);
        const travel = COAST_MS * (1 - Math.exp(-elapsed / COAST_MS));
        camera = keepOnSheet(
          { ...from, x: from.x + velocity.x * travel, y: from.y + velocity.y * travel },
          on,
        );
        return speed * Math.exp(-elapsed / COAST_MS) < 0.02;
      };
      schedule();
    },

    /** Stops all movement, for when the map leaves the screen. */
    dispose() {
      stop();
      held = false;
      if (frame !== null) timing.cancel(frame);
      frame = null;
    },
  };
}
