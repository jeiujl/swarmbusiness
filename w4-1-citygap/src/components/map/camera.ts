import type { MapView } from "@/lib/state";
import type { Bounds } from "./drawing";

/**
 * The arithmetic of looking at the sheet. A camera maps map units to screen pixels:
 * screen = map × scale + offset.
 */
export interface Camera {
  /** Pixels per map unit. */
  scale: number;
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** Pixels along each edge that something else covers. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Point {
  x: number;
  y: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Everything the camera has to respect: the city it frames and the paper it may show. */
export interface Stage {
  size: Size;
  insets: Insets;
  /** What "whole city" means. */
  city: Bounds;
  /** Edge of the drawn sheet. */
  sheet: Bounds;
  /** The title block in the bottom right corner. */
  corner?: Size;
}

/** Pixels per unit where 25 metres is 18 pixels. Closer than this, the linework has nothing to add. */
export const MAX_SCALE = 18;
const CITY_MARGIN = 10;
/** Share of the spare height that goes above the city. The rest is lake, where the title block sits. */
const SPARE_ABOVE = 0.24;
const MAX_SPARE_ABOVE = 96;
/** On a tall narrow screen the whole city would be a thin band, so start closer to the centre. */
const TALL_START = { aspect: 0.8, fill: 0.86 };
/** How far past the edge of the sheet a person can drag, as a share of the screen. */
const SLACK = 0.12;

export function freeArea({ size, insets }: Pick<Stage, "size" | "insets">) {
  return {
    left: insets.left,
    top: insets.top,
    width: Math.max(1, size.width - insets.left - insets.right),
    height: Math.max(1, size.height - insets.top - insets.bottom),
  };
}

/** The scale at which the whole city just fits. Zoom 1 in the store. */
export function cityScale(stage: Stage): number {
  const free = freeArea(stage);
  const [minU, minV, maxU, maxV] = stage.city;
  return Math.max(
    0.02,
    Math.min(
      (free.width - CITY_MARGIN * 2) / (maxU - minU),
      (free.height - CITY_MARGIN * 2) / (maxV - minV),
    ),
  );
}

export function wholeCity(stage: Stage): Camera {
  const free = freeArea(stage);
  const scale = cityScale(stage);
  const [minU, minV, maxU, maxV] = stage.city;
  const spare = Math.max(0, free.height - (maxV - minV) * scale);
  const top = Math.max(CITY_MARGIN, Math.min(spare / 2, spare * SPARE_ABOVE, MAX_SPARE_ABOVE));
  return {
    scale,
    x: free.left + free.width / 2 - ((minU + maxU) / 2) * scale,
    y: free.top + top - minV * scale,
  };
}

/** Where the map opens: the whole city, or its middle on a phone held upright. */
export function homeCamera(stage: Stage): Camera {
  const free = freeArea(stage);
  if (free.width / free.height > TALL_START.aspect) return wholeCity(stage);
  const [minU, minV, maxU, maxV] = stage.city;
  const scale = Math.max(cityScale(stage), (free.height * TALL_START.fill) / (maxV - minV));
  /* The old city sits a little west and south of the middle. */
  const u = minU + (maxU - minU) * 0.44;
  const v = minV + (maxV - minV) * 0.52;
  return {
    scale,
    x: free.left + free.width / 2 - u * scale,
    y: free.top + free.height / 2 - v * scale,
  };
}

export interface FitOptions {
  /** Space kept around the target, as a share of the shorter side of the free area. */
  margin?: number;
  maxScale?: number;
  /** The target is the circle inside the bounds, so its curve can pass close to a corner. */
  round?: boolean;
}

/** Fits an area into the part of the screen the panels and the title block leave free. */
export function fitCamera(
  stage: Stage,
  bounds: Bounds,
  { margin = 0.06, maxScale = MAX_SCALE, round = false }: FitOptions = {},
): Camera {
  const [minU, minV, maxU, maxV] = bounds;
  const free = freeArea(stage);
  const around = Math.min(free.width, free.height) * margin * 2;
  const scale = Math.min(
    maxScale,
    (free.width - around) / Math.max(1, maxU - minU),
    (free.height - around) / Math.max(1, maxV - minV),
  );
  const centred = {
    scale,
    x: free.left + free.width / 2 - ((minU + maxU) / 2) * scale,
    y: free.top + free.height / 2 - ((minV + maxV) / 2) * scale,
  };
  return keepOnSheet(clearOfCorner(centred, bounds, round, stage), stage);
}

const CORNER_GAP = 14;

/** Moves a fitted target up or left, as far as there is room, until the title block is clear of it. */
function clearOfCorner(
  camera: Camera,
  [minU, minV, maxU, maxV]: Bounds,
  round: boolean,
  stage: Stage,
): Camera {
  if (!stage.corner?.width) return camera;
  const free = freeArea(stage);
  const edgeX = stage.size.width - stage.corner.width - CORNER_GAP;
  const edgeY = stage.size.height - stage.corner.height - CORNER_GAP;
  const halfWidth = ((maxU - minU) / 2) * camera.scale;
  const halfHeight = ((maxV - minV) / 2) * camera.scale;
  let { x, y } = camera;
  /* The first pass uses the direction that needs less, the second whatever is still missing. */
  for (let pass = 0; pass < 2; pass++) {
    const toEdgeX = edgeX - (x + ((minU + maxU) / 2) * camera.scale);
    const toEdgeY = edgeY - (y + ((minV + maxV) / 2) * camera.scale);
    const reach = (half: number, away: number) =>
      round ? Math.sqrt(Math.max(0, half ** 2 - Math.max(0, away) ** 2)) : half;
    const needLeft = reach(halfWidth, toEdgeY) - toEdgeX;
    const needUp = reach(halfHeight, toEdgeX) - toEdgeY;
    if (needLeft <= 0 || needUp <= 0) break;
    const roomLeft = Math.max(0, edgeX - toEdgeX - halfWidth - free.left - CORNER_GAP);
    const roomUp = Math.max(0, edgeY - toEdgeY - halfHeight - free.top - CORNER_GAP);
    const missingLeft = Math.max(0, needLeft - roomLeft);
    const missingUp = Math.max(0, needUp - roomUp);
    if (missingLeft < missingUp || (missingLeft === missingUp && needLeft < needUp)) {
      x -= Math.min(needLeft, roomLeft);
    } else {
      y -= Math.min(needUp, roomUp);
    }
  }
  return { ...camera, x, y };
}

export function clampScale(scale: number, stage: Stage): number {
  return Math.min(MAX_SCALE, Math.max(cityScale(stage), scale));
}

/** Zooms while the point under the pointer stays still. */
export function zoomAt(camera: Camera, factor: number, at: Point, stage: Stage): Camera {
  const scale = clampScale(camera.scale * factor, stage);
  const ratio = scale / camera.scale;
  return keepOnSheet(
    { scale, x: at.x - (at.x - camera.x) * ratio, y: at.y - (at.y - camera.y) * ratio },
    stage,
  );
}

/** Stops the sheet from being dragged off the table. */
export function keepOnSheet(camera: Camera, stage: Stage): Camera {
  const { size, sheet } = stage;
  const whole = wholeCity(stage);
  /* At the whole-city view more paper can show than the sheet has, so that view is always allowed. */
  const minU = Math.min(sheet[0], -whole.x / whole.scale);
  const minV = Math.min(sheet[1], -whole.y / whole.scale);
  const maxU = Math.max(sheet[2], (size.width - whole.x) / whole.scale);
  const maxV = Math.max(sheet[3], (size.height - whole.y) / whole.scale);
  const limit = (offset: number, length: number, low: number, high: number) => {
    const slack = length * SLACK;
    const most = slack - low * camera.scale;
    const least = length - slack - high * camera.scale;
    return least > most ? (least + most) / 2 : Math.min(most, Math.max(least, offset));
  };
  return {
    scale: camera.scale,
    x: limit(camera.x, size.width, minU, maxU),
    y: limit(camera.y, size.height, minV, maxV),
  };
}

export function toView(camera: Camera, stage: Stage): MapView {
  const round = (value: number, digits: number) => Number(value.toFixed(digits));
  return {
    u: round((stage.size.width / 2 - camera.x) / camera.scale, 2),
    v: round((stage.size.height / 2 - camera.y) / camera.scale, 2),
    zoom: round(camera.scale / cityScale(stage), 4),
  };
}

export function fromView(view: MapView, stage: Stage): Camera {
  const scale = clampScale(view.zoom * cityScale(stage), stage);
  return keepOnSheet(
    {
      scale,
      x: stage.size.width / 2 - view.u * scale,
      y: stage.size.height / 2 - view.v * scale,
    },
    stage,
  );
}

/**
 * Position along a glide, t from 0 to 1. Scale changes geometrically and the offset follows it, so
 * the glide zooms about one fixed point instead of swinging sideways.
 */
export function between(from: Camera, to: Camera, t: number): Camera {
  if (t >= 1) return to;
  const scale = from.scale * (to.scale / from.scale) ** t;
  const change = to.scale - from.scale;
  const along = Math.abs(change) < from.scale * 0.02 ? t : (scale - from.scale) / change;
  return {
    scale,
    x: from.x + (to.x - from.x) * along,
    y: from.y + (to.y - from.y) * along,
  };
}

export function ease(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

export function sameCamera(a: Camera, b: Camera): boolean {
  return (
    Math.abs(a.scale / b.scale - 1) < 1e-4 && Math.abs(a.x - b.x) < 0.3 && Math.abs(a.y - b.y) < 0.3
  );
}
