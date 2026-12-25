import { describe, expect, it } from "vitest";
import { buildCityModel } from "@/lib/engine";
import type { MapPoint } from "@/lib/types";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import {
  areaLabelOptions,
  insideCircle,
  placeLabels,
  planLabels,
  pointLabelOptions,
  quietest,
  type AreaLabelBox,
  type LabelBox,
} from "./labels";
import { ringsOf } from "./shapes";
import { typeScale } from "./sizes";
import { textWidth } from "./text-width";

const box = (u: number, v: number, width = 60, from = 0.2): LabelBox => ({
  u,
  v,
  dx: 0,
  dy: 0,
  width,
  height: 12,
  from,
});

const square = (size: number): MapPoint[][] => [
  [
    [-size, -size],
    [size, -size],
    [size, size],
    [-size, size],
  ],
];

describe("planLabels", () => {
  it("shows a label that stands alone as soon as it suits its place", () => {
    const [label] = planLabels([[box(0, 0)]]);
    expect(label?.from).toBeCloseTo(0.2, 1);
  });

  it("holds back the less important of two neighbors until both fit", () => {
    const [first, second] = planLabels([[box(0, 0)], [box(20, 0)]]);
    expect(second!.from).toBeGreaterThan(first!.from);
    expect(20 * second!.from).toBeGreaterThanOrEqual(60 * typeScale(second!.from));
  });

  it("uses a second position when the first is taken", () => {
    const beside = pointLabelOptions("Christie", [0, 0], { size: 11, clear: 6, from: 2 });
    const [, moved] = planLabels([[box(20, 0, 60, 2)], beside]);
    expect(moved?.box).toBe(beside[1]);
    expect(moved?.from).toBeCloseTo(2, 0);
  });

  it("prefers a position that leaves the marks uncovered", () => {
    const marks = { points: [[4, 0]] as MapPoint[], reach: 6 };
    const [label] = planLabels([[box(0, 0), box(0, 100)]], marks);
    expect(label?.box.v).toBe(100);
  });

  it("covers a mark rather than leave a name out", () => {
    const marks = { points: [[0, 0]] as MapPoint[], reach: 6 };
    const [label] = planLabels([[box(0, 0)]], marks);
    expect(label?.from).toBeCloseTo(0.2, 1);
  });

  it("gives up on labels that sit on the same spot", () => {
    expect(planLabels([[box(0, 0)], [box(0, 0)]])[1]).toBeNull();
  });
});

describe("insideCircle", () => {
  const [right, left] = pointLabelOptions("Dundas Food Hall", [60, 0], {
    size: 11,
    clear: 8,
    from: 0.6,
  });

  it("waits until the name fits between its mark and the edge", () => {
    const held = insideCircle(right, [0, 0], 100);
    expect(held.from).toBeCloseTo((8 + right.width) / 40);
    expect(60 * held.from + 8 + right.width).toBeCloseTo(100 * held.from);
  });

  it("leaves a name alone that has room towards the middle", () => {
    expect(insideCircle(left, [0, 0], 100).from).toBeCloseTo(Math.max(0.6, (8 + left.width) / 160));
  });
});

describe("placeLabels", () => {
  const picture = { width: 200, height: 100, taken: [] };
  const toPixels = ([u, v]: MapPoint): MapPoint => [u, v];
  const beside = (u: number, v: number) =>
    pointLabelOptions("Dundas Food Hall", [u, v], { size: 11, clear: 8, from: 0 });

  it("moves a label that would leave the picture to the other side", () => {
    const [label] = placeLabels([{ options: beside(170, 50) }], toPixels, picture);
    expect(label?.align).toBe("end");
  });

  it("drops a label when every position is taken", () => {
    const everything = { left: 0, top: 0, right: 200, bottom: 100 };
    expect(
      placeLabels([{ options: beside(100, 50) }], toPixels, { ...picture, taken: [everything] }),
    ).toEqual([null]);
  });

  it("keeps a station name off its own line", () => {
    const line = [{ left: 0, right: 200, top: 48, bottom: 52 }];
    const [label] = placeLabels([{ options: beside(100, 50), avoid: line }], toPixels, picture);
    expect(label?.align).toBe("middle");
  });
});

describe("areaLabelOptions", () => {
  it("breaks a long name in a narrow place", () => {
    const options = areaLabelOptions("Church and Wellesley", [0, 0, 20], square(20));
    const soonest = options.reduce((a, b) => (b.from < a.from ? b : a));
    expect(soonest.lines).toEqual(["Church and", "Wellesley"]);
  });

  it("waits until the name fits between the boundaries", () => {
    const [oneLine] = areaLabelOptions("Agincourt", [0, 0, 30], square(30));
    const width = textWidth("Agincourt", 11.5, "serif") * typeScale(oneLine.from);
    expect(60 * oneLine.from).toBeGreaterThanOrEqual(width * 0.8 - 0.01);
  });
});

describe("the 112 Toronto names", () => {
  const { dataset, geometry } = loadDemoFromDisk();
  const model = buildCityModel(dataset, geometry);
  const areas = dataset.neighborhoods
    .slice()
    .sort((a, b) => geometry[b.id].label[2] - geometry[a.id].label[2]);
  const plan = planLabels<AreaLabelBox>(
    areas.map((area) =>
      areaLabelOptions(
        area.name,
        geometry[area.id].label,
        ringsOf(geometry[area.id], model.projection),
      ),
    ),
  );

  it("all appear by the closest zoom", () => {
    expect(areas.filter((_, i) => plan[i] === null).map((area) => area.name)).toEqual([]);
    expect(Math.max(...plan.map((label) => label!.from))).toBeLessThan(8);
  });

  it("fill a laptop screen without crowding it", () => {
    const shown = plan.filter((label) => label!.from <= 0.48).length;
    expect(shown).toBeGreaterThan(18);
    expect(shown).toBeLessThan(70);
  });

  it("never touch at any scale", () => {
    for (const scale of [0.38, 0.48, 0.76, 1.1, 2, 4, 8]) {
      const type = typeScale(scale);
      const boxes = plan
        .filter((label) => label !== null)
        .filter((label) => label.from <= scale)
        .map(({ box: { u, v, width, height } }) => ({
          x: u * scale,
          y: v * scale,
          w: width * type,
          h: height * type,
        }));
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          const apart =
            Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
          expect(apart).toBe(true);
        }
      }
    }
  });
});

describe("quietest", () => {
  const place = (left: number) => ({ left, right: left + 30, top: 0, bottom: 40 });
  const mark = (x: number) => ({ left: x - 5, right: x + 5, top: 10, bottom: 20 });
  const [first, second] = [place(200), place(0)];

  it("keeps the first place while it is free", () => {
    expect(quietest([first, second], [])).toBe(first);
    expect(quietest([first, second], [mark(15)])).toBe(first);
  });

  it("moves away from something drawn there, and takes the emptier place when none is free", () => {
    expect(quietest([first, second], [mark(215)])).toBe(second);
    expect(quietest([first, second], [mark(210), mark(220), mark(15)])).toBe(second);
  });
});
