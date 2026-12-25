import { describe, expect, it } from "vitest";
import {
  multiples,
  placeLabels,
  rulerMsAt,
  rulerScale,
  rulerX,
  scaleLabel,
  textWidth,
} from "./ruler-geometry";

const FOUR_SECONDS = { durationMs: 4_000, minorMs: 100, majorMs: 1_000 };
const PITCH = { durationMs: 60_000, minorMs: 100, majorMs: 1_000 };

describe("rulerScale", () => {
  it("draws every tenth of a second when there is room", () => {
    expect(rulerScale({ ...FOUR_SECONDS, width: 1200 })).toEqual({
      minorMs: 100,
      midMs: 500,
      labelMs: 1_000,
    });
    expect(rulerScale({ ...FOUR_SECONDS, width: 280 }).minorMs).toBe(100);
  });

  it.each([280, 360, 480, 640, 768, 900, 1024, 1200])(
    "keeps a minute readable at %ipx",
    (width) => {
      const scale = rulerScale({ ...PITCH, width });
      const px = (ms: number) => (ms / PITCH.durationMs) * width;
      expect(px(scale.minorMs)).toBeGreaterThanOrEqual(3);
      expect(px(scale.labelMs)).toBeGreaterThanOrEqual(44);
      expect(scale.labelMs % scale.minorMs).toBe(0);
      if (scale.midMs) {
        expect(scale.labelMs % scale.midMs).toBe(0);
        expect(scale.midMs % scale.minorMs).toBe(0);
      }
    },
  );

  it("respects a coarser spacing chosen by the caller", () => {
    expect(rulerScale({ durationMs: 60_000, minorMs: 1_000, majorMs: 10_000, width: 900 })).toEqual(
      { minorMs: 1_000, midMs: 5_000, labelMs: 10_000 },
    );
  });

  it("still answers when nothing fits", () => {
    const scale = rulerScale({ ...FOUR_SECONDS, width: 20 });
    expect(scale.labelMs).toBe(4_000);
    expect(multiples(scale.minorMs, 4_000).length).toBeLessThanOrEqual(5);
  });
});

describe("rulerX", () => {
  const track = { durationMs: 3_700, width: 613, dpr: 1 };

  it("lands every tick on a whole pixel inside the track", () => {
    for (const ms of multiples(100, track.durationMs)) {
      const x = rulerX(ms, track);
      expect(Number.isInteger(x)).toBe(true);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + 1).toBeLessThanOrEqual(track.width);
    }
  });

  it("uses the finer grid of a sharper screen", () => {
    const x = rulerX(1_300, { ...track, dpr: 2 });
    expect(Number.isInteger(x * 2)).toBe(true);
  });

  it("clamps time outside the ruler", () => {
    expect(rulerX(-50, track)).toBe(0);
    expect(rulerX(9_999, track)).toBe(612);
  });
});

describe("rulerMsAt", () => {
  it("turns a position into time, to the hundredth", () => {
    expect(rulerMsAt(0.5, 3_700)).toBe(1_850);
    expect(rulerMsAt(-1, 3_700)).toBe(0);
    expect(rulerMsAt(2, 3_700)).toBe(3_700);
  });
});

describe("scaleLabel", () => {
  it("counts a pitch in seconds and anything longer in minutes", () => {
    expect(scaleLabel(60_000, 60_000)).toBe("60s");
    expect(scaleLabel(500, 2_000)).toBe("0.5s");
    expect(scaleLabel(90_000, 180_000)).toBe("1:30");
  });
});

describe("placeLabels", () => {
  const label = (id: string, x: number, width = 40, weight = 0) => ({ id, x, width, weight });

  it("centres labels and keeps them inside the track", () => {
    const placed = placeLabels([label("start", 0), label("middle", 200), label("end", 400)], 400);
    expect(placed.get("start")).toBe(0);
    expect(placed.get("middle")).toBe(180);
    expect(placed.get("end")).toBe(360);
  });

  it("drops the less important of two that would touch", () => {
    const placed = placeLabels([label("a", 100), label("b", 130, 40, 1)], 400);
    expect([...placed.keys()]).toEqual(["b"]);
  });

  it("never overlaps, however many are asked for", () => {
    const requests = Array.from({ length: 40 }, (_, i) =>
      label(String(i), i * 9, 30 + (i % 5) * 8),
    );
    const boxes = [...placeLabels(requests, 360)].map(([id, left]) => ({
      left,
      right: left + requests[Number(id)].width,
    }));
    boxes.sort((a, b) => a.left - b.left);
    boxes.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThan(boxes[i].right));
  });

  it("skips a label wider than the whole track", () => {
    expect(placeLabels([label("wide", 50, 500)], 300).size).toBe(0);
  });
});

describe("textWidth", () => {
  it("grows with the text and the font size", () => {
    expect(textWidth("Booked", 11)).toBeGreaterThan(textWidth("Slot", 11));
    expect(textWidth("Booked", 12.4)).toBeGreaterThan(textWidth("Booked", 11));
  });
});
