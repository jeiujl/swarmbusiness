import { describe, expect, it } from "vitest";
import type { MapPoint } from "@/lib/types";
import {
  between,
  cityScale,
  fitCamera,
  fromView,
  homeCamera,
  keepOnSheet,
  MAX_SCALE,
  toView,
  wholeCity,
  zoomAt,
  type Camera,
  type Stage,
} from "./camera";

const stage = (width: number, height: number, bottom = 0): Stage => ({
  size: { width, height },
  insets: { top: 0, right: 0, bottom, left: 0 },
  city: [-786, -425, 924, 403],
  sheet: [-860, -480, 980, 900],
});
const LAPTOP = stage(860, 848);
const PHONE = stage(390, 768, 150);

const onScreen = (camera: Camera, u: number, v: number) => ({
  x: u * camera.scale + camera.x,
  y: v * camera.scale + camera.y,
});

describe("the whole-city view", () => {
  it("shows all of the city, nearer the top so the lake fills the rest", () => {
    const camera = wholeCity(LAPTOP);
    const northWest = onScreen(camera, -786, -425);
    const southEast = onScreen(camera, 924, 403);
    expect(northWest.x).toBeGreaterThanOrEqual(0);
    expect(southEast.x).toBeLessThanOrEqual(860);
    expect(northWest.y).toBeGreaterThan(0);
    expect(northWest.y).toBeLessThan(848 - southEast.y);
  });

  it("keeps a city that fills its sheet out from under the title block", () => {
    const corner = { width: 316, height: 148 };
    const square: Stage = { ...stage(822, 812), city: [0, 0, 700, 700], corner };
    const rounded: MapPoint[] = [
      [700, 420],
      [640, 600],
      [420, 700],
    ];
    const covered = { ...square, southEast: rounded };
    const camera = wholeCity(covered);
    for (const [u, v] of rounded) {
      const { x, y } = onScreen(camera, u, v);
      expect(x < 822 - 316 || y < 812 - 148).toBe(true);
    }
    expect(onScreen(camera, 0, 0).x).toBeGreaterThan(0);
    expect(onScreen(camera, 0, 0).y).toBeGreaterThan(0);
    expect(camera.scale).toBeGreaterThan(cityScale(square) * 0.85);
    expect(toView(camera, covered).zoom).toBe(1);
  });

  it("stays centered when the title block covers nothing", () => {
    const beside: MapPoint[] = [
      [924, 0],
      [-600, 403],
    ];
    const withBlock = { ...LAPTOP, corner: { width: 316, height: 165 }, southEast: beside };
    expect(wholeCity(withBlock)).toEqual(wholeCity(LAPTOP));
  });

  it("is zoom 1", () => {
    expect(toView(wholeCity(LAPTOP), LAPTOP).zoom).toBe(1);
    expect(homeCamera(LAPTOP)).toEqual(wholeCity(LAPTOP));
  });

  it("opens closer in on an upright phone, clear of the bottom sheet", () => {
    const camera = homeCamera(PHONE);
    expect(camera.scale).toBeGreaterThan(cityScale(PHONE) * 1.5);
    expect(onScreen(camera, 0, 403).y).toBeLessThan(768 - 150);
  });
});

describe("zoomAt", () => {
  it("keeps the place under the pointer still", () => {
    const start = fromView({ u: 0, v: 0, zoom: 3 }, LAPTOP);
    const at = { x: 500, y: 300 };
    const place = { u: (at.x - start.x) / start.scale, v: (at.y - start.y) / start.scale };
    const after = onScreen(zoomAt(start, 1.7, at, LAPTOP), place.u, place.v);
    expect(after.x).toBeCloseTo(at.x);
    expect(after.y).toBeCloseTo(at.y);
  });

  it("stops at the whole city and at the closest useful view", () => {
    const start = fromView({ u: 0, v: 0, zoom: 3 }, LAPTOP);
    expect(zoomAt(start, 0.001, { x: 0, y: 0 }, LAPTOP).scale).toBeCloseTo(cityScale(LAPTOP));
    expect(zoomAt(start, 1000, { x: 0, y: 0 }, LAPTOP).scale).toBe(MAX_SCALE);
  });
});

describe("fitCamera", () => {
  it("centers the area in the space above a bottom sheet", () => {
    const covered = stage(390, 768, 400);
    const camera = fitCamera(covered, [-20, -20, 20, 20]);
    const center = onScreen(camera, 0, 0);
    expect(center.x).toBeCloseTo(195);
    expect(center.y).toBeCloseTo(184);
    expect(onScreen(camera, 0, 20).y).toBeLessThan(368);
  });

  it("keeps a target clear of the title block while there is room to move it", () => {
    const withBlock = { ...stage(984, 812), corner: { width: 316, height: 165 } };
    const camera = fitCamera(withBlock, [-10, -10, 10, 10], { margin: 0.08 });
    const corner = onScreen(camera, 10, 10);
    expect(corner.x < 984 - 316 || corner.y < 812 - 165).toBe(true);
    expect(onScreen(camera, -10, -10).x).toBeGreaterThan(0);
    expect(onScreen(camera, -10, -10).y).toBeGreaterThan(0);
  });

  it("lets a circle pass close to the title block", () => {
    const withBlock = { ...stage(984, 812), corner: { width: 316, height: 165 } };
    const camera = fitCamera(withBlock, [-30, -30, 30, 30], { margin: 0.05, round: true });
    const center = onScreen(camera, 0, 0);
    const distance = Math.hypot(984 - 316 - center.x, 812 - 165 - center.y);
    expect(camera.scale).toBeCloseTo((812 * 0.9) / 60);
    expect(distance).toBeGreaterThan(30 * camera.scale);
  });

  it("shows a target smaller when a low window leaves too little beside the title block", () => {
    const low = { ...stage(642, 560), corner: { width: 316, height: 164 } };
    const camera = fitCamera(low, [-30, -30, 30, 30], { margin: 0.04, round: true });
    const center = onScreen(camera, 0, 0);
    const radius = 30 * camera.scale;
    expect(Math.hypot(642 - 316 - center.x, 560 - 164 - center.y)).toBeGreaterThan(radius);
    expect(Math.min(center.x, center.y)).toBeGreaterThan(radius);
    expect(radius).toBeGreaterThan(180);
  });

  it("respects the closest scale it is given", () => {
    expect(fitCamera(LAPTOP, [0, 0, 1, 1], { maxScale: 6 }).scale).toBe(6);
  });
});

describe("keepOnSheet", () => {
  it("lets the whole-city view through unchanged", () => {
    const camera = wholeCity(LAPTOP);
    const kept = keepOnSheet(camera, LAPTOP);
    expect(kept.x).toBeCloseTo(camera.x);
    expect(kept.y).toBeCloseTo(camera.y);
  });

  it("pulls a lost map back", () => {
    const camera = keepOnSheet({ scale: 4, x: 90_000, y: -90_000 }, LAPTOP);
    expect(onScreen(camera, -860, 0).x).toBeLessThanOrEqual(860 * 0.12 + 1);
  });
});

describe("saved views", () => {
  it("survive a round trip", () => {
    const camera = fitCamera(LAPTOP, [100, 50, 180, 120]);
    const back = fromView(toView(camera, LAPTOP), LAPTOP);
    expect(back.scale).toBeCloseTo(camera.scale, 2);
    expect(back.x).toBeCloseTo(camera.x, 0);
  });
});

describe("between", () => {
  const from = wholeCity(LAPTOP);
  const to = fitCamera(LAPTOP, [-420, 100, -340, 160]);

  it("starts and ends exactly where it should", () => {
    expect(between(from, to, 0)).toEqual(from);
    expect(between(from, to, 1)).toBe(to);
  });

  it("zooms about one fixed point", () => {
    const fixed = (to.x * from.scale - from.x * to.scale) / (from.scale - to.scale);
    for (const t of [0.2, 0.5, 0.8]) {
      const camera = between(from, to, t);
      const u = (fixed - from.x) / from.scale;
      expect(u * camera.scale + camera.x).toBeCloseTo(fixed, 5);
    }
  });
});
