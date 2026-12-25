import { beforeEach, describe, expect, it } from "vitest";
import type { MapView } from "@/lib/state";
import { homeCamera, wholeCity, type Stage } from "./camera";
import { createMapController } from "./map-controller";

const STAGE: Stage = {
  size: { width: 860, height: 848 },
  insets: { top: 0, right: 0, bottom: 0, left: 0 },
  city: [-786, -425, 924, 403],
  sheet: [-860, -480, 980, 900],
};

let clock = 0;
let queue: ((now: number) => void)[] = [];
let settled: (MapView | null)[] = [];
let frames = 0;

function setUp(reducedMotion = false) {
  const controller = createMapController((view) => settled.push(view), {
    request: (callback) => queue.push(callback),
    cancel: () => (queue = []),
    now: () => clock,
    reducedMotion: () => reducedMotion,
  });
  controller.subscribe(() => frames++);
  return controller;
}

/** Runs frames of 16 ms until nothing is scheduled. */
function play(limit = 200) {
  let count = 0;
  while (queue.length > 0 && count++ < limit) {
    clock += 16;
    for (const callback of queue.splice(0)) callback(clock);
  }
  return count;
}

beforeEach(() => {
  clock = 0;
  queue = [];
  settled = [];
  frames = 0;
});

describe("the map controller", () => {
  it("opens on the whole city without moving", () => {
    const controller = setUp();
    controller.open(STAGE, null);
    expect(controller.camera()).toEqual(homeCamera(STAGE));
    expect(queue).toHaveLength(0);
    expect(settled).toEqual([]);
  });

  it("glides to a neighborhood in about 350 ms and reports the view once", () => {
    const controller = setUp();
    controller.open(STAGE, null);
    controller.look({ kind: "fit", bounds: [-420, 100, -340, 160] });
    const count = play();
    expect(count * 16).toBeGreaterThanOrEqual(350);
    expect(count * 16).toBeLessThan(400);
    expect(frames).toBeGreaterThan(20);
    expect(settled).toHaveLength(1);
    expect(settled[0]!.zoom).toBeGreaterThan(5);
  });

  it("jumps there under reduced motion", () => {
    const controller = setUp(true);
    controller.open(STAGE, null);
    controller.look({ kind: "fit", bounds: [-420, 100, -340, 160] });
    expect(queue).toHaveLength(0);
    expect(settled).toHaveLength(1);
  });

  it("reports the opening view as null", () => {
    const controller = setUp();
    controller.open(STAGE, { u: 10, v: 10, zoom: 4 });
    controller.look({ kind: "home" });
    play();
    expect(settled).toEqual([null]);
    expect(controller.camera().scale).toBeCloseTo(wholeCity(STAGE).scale);
  });

  it("refits when the space changes during a glide, without starting over", () => {
    const controller = setUp();
    controller.open(STAGE, null);
    controller.look({ kind: "fit", bounds: [-420, 100, -340, 160] });
    play(5);
    controller.resize({ ...STAGE, size: { width: 700, height: 848 } });
    const count = play();
    expect(count * 16).toBeLessThan(300);
    const { scale, x } = controller.camera();
    expect(-380 * scale + x).toBeCloseTo(350, 0);
  });

  it("leaves the map where it is when the space changes after a drag", () => {
    const controller = setUp();
    controller.open(STAGE, { u: 0, v: 0, zoom: 5 });
    const before = controller.camera();
    controller.resize({ ...STAGE, size: { width: 960, height: 848 } });
    expect(controller.camera().x).toBeCloseTo(before.x);
    expect(controller.camera().scale).toBeCloseTo(before.scale);
  });

  it("adds up wheel steps and zooms about the pointer", () => {
    const controller = setUp();
    controller.open(STAGE, { u: 0, v: 0, zoom: 3 });
    const before = controller.camera();
    const at = { x: 600, y: 200 };
    controller.wheel(1.2, at);
    controller.wheel(1.2, at);
    play();
    const after = controller.camera();
    expect(after.scale / before.scale).toBeCloseTo(1.44, 2);
    expect((at.x - after.x) / after.scale).toBeCloseTo((at.x - before.x) / before.scale, 1);
    expect(settled).toHaveLength(1);
  });

  it("lets a double click take over from the glide of the first click", async () => {
    const controller = setUp();
    controller.open(STAGE, { u: 0, v: 0, zoom: 3 });
    const { scale } = controller.camera();
    controller.delayLook(180);
    controller.look({ kind: "fit", bounds: [-420, 100, -340, 160] });
    expect(queue).toHaveLength(0);
    controller.zoomBy(2, { x: 400, y: 400 });
    play();
    expect(controller.camera().scale).toBeCloseTo(scale * 2);
  });

  it("coasts after a fast drag and stops after a slow one", () => {
    const controller = setUp();
    controller.open(STAGE, { u: 0, v: 0, zoom: 6 });
    const { x } = controller.camera();
    controller.hold();
    controller.release({ x: 0.1, y: 0 });
    expect(play()).toBe(1);
    expect(controller.camera().x).toBe(x);
    controller.hold();
    controller.release({ x: 1, y: 0 });
    play();
    expect(controller.camera().x).toBeGreaterThan(x + 100);
    expect(settled).toHaveLength(2);
  });
});
