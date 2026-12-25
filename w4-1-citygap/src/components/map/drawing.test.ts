import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Basemap } from "@/lib/geo";
import { boundsOf, chunkPath, drawingOf, intersects, parsePath } from "./drawing";

const basemap = JSON.parse(
  readFileSync(new URL("../../data/geo/basemap.json", import.meta.url), "utf8"),
) as Basemap;

const pieceCount = (d: string) => d.split("M").length - 1;

describe("parsePath", () => {
  it("follows relative steps from an absolute start", () => {
    expect(parsePath("M10 20l5 0 0-5.5z")).toEqual([
      {
        points: [
          [10, 20],
          [15, 20],
          [15, 14.5],
        ],
        closed: true,
      },
    ]);
  });

  it("separates subpaths", () => {
    expect(parsePath("M0 0l1 1M5 5l-1 0")).toHaveLength(2);
  });
});

describe("chunkPath", () => {
  it("keeps every line and joins pieces end to end", () => {
    const steps = Array.from({ length: 100 }, () => "1 0").join(" ");
    const chunks = chunkPath(`M0 0l${steps}`, 40);
    expect(chunks).toHaveLength(1);
    expect(pieceCount(chunks[0].d)).toBe(3);
    expect(chunks[0].bounds).toEqual([0, 0, 100, 0]);
  });

  it("closes closed shapes", () => {
    const [chunk] = chunkPath("M0 0l10 0 0 10z");
    expect(chunk.d.endsWith("L0.0 0.0")).toBe(true);
  });

  it("separates pieces that are far apart", () => {
    expect(chunkPath("M0 0l1 1M900 400l1 1")).toHaveLength(2);
  });
});

describe("the Toronto basemap", () => {
  it("uses only the path commands the parser reads", () => {
    const layers = [
      basemap.city,
      basemap.lake,
      basemap.shoreline,
      basemap.rivers,
      basemap.rail,
      basemap.contours.minor,
      basemap.contours.major,
      ...basemap.waterlines,
      ...Object.values(basemap.roads),
      ...Object.values(basemap.transit),
      ...basemap.fabric.map((area) => area.d),
    ];
    for (const layer of layers) expect(layer.replace(/[-\d.\s,]/g, "")).toMatch(/^[Mlz]+$/);
  });

  it("is cut once and covers the same ground", () => {
    const drawing = drawingOf(basemap);
    expect(drawingOf(basemap)).toBe(drawing);
    const whole = boundsOf(parsePath(basemap.roads.arterial).flatMap((line) => line.points));
    for (const chunk of drawing.roads.arterial) expect(intersects(chunk.bounds, whole)).toBe(true);
    expect(drawing.roads.collector.length).toBeGreaterThan(20);
  });
});
