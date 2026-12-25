import { describe, expect, it } from "vitest";
import {
  axisEnd,
  axisLabels,
  axisTicks,
  heightBetween,
  median,
  pileUp,
  shareAt,
} from "./strip-geometry";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("axisEnd", () => {
  it("is a day, unless somebody waited longer", () => {
    expect(axisEnd(4 * SECOND)).toBe(DAY);
    expect(axisEnd(DAY)).toBe(DAY);
    expect(axisEnd(27 * HOUR)).toBe(2 * DAY);
  });
});

describe("shareAt", () => {
  it("runs from one second to the end", () => {
    expect(shareAt(SECOND, DAY)).toBe(0);
    expect(shareAt(DAY, DAY)).toBe(1);
    expect(shareAt(200, DAY)).toBe(0);
    expect(shareAt(5 * DAY, DAY)).toBe(1);
  });

  it("gives every tenfold wait the same distance", () => {
    const first = shareAt(10 * SECOND, DAY) - shareAt(SECOND, DAY);
    const later = shareAt(10 * MINUTE, DAY) - shareAt(MINUTE, DAY);
    expect(first).toBeCloseTo(later);
  });
});

describe("axisTicks", () => {
  for (const width of [280, 360, 700, 1100, 1300]) {
    for (const end of [DAY, 2 * DAY, 5 * DAY]) {
      it(`stays legible at ${width}px over ${end / DAY} days`, () => {
        const ticks = axisTicks(width, end);
        const xs = ticks.map(({ ms }) => shareAt(ms, end) * width);
        const gaps = xs.slice(1).map((x, i) => x - xs[i]);
        expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2.99);
        for (const { ms } of axisLabels(end)) {
          expect(
            ticks.some((tick) => tick.ms === ms),
            `${ms}`,
          ).toBe(true);
        }
      });
    }
  }

  it("draws finer ticks when there is room for them", () => {
    expect(axisTicks(1100, DAY).length).toBeGreaterThan(axisTicks(330, DAY).length * 1.5);
  });

  it("makes only the main labels tall", () => {
    const tall = axisTicks(1100, DAY).filter(({ level }) => level === "tall");
    expect(tall.map(({ ms }) => ms)).toEqual([
      SECOND,
      10 * SECOND,
      MINUTE,
      10 * MINUTE,
      HOUR,
      8 * HOUR,
      DAY,
    ]);
  });
});

describe("pileUp", () => {
  const box = { width: 1000, endMs: DAY, pitches: [10], maxHeight: 5000 };
  const crowd = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ ms: 3200 + ((i * 397) % 1800) }));

  it("never puts two dots in the same place", () => {
    const places = pileUp(crowd(120), box).dots.map(({ x, lift }) => `${x},${lift}`);
    expect(new Set(places).size).toBe(120);
  });

  it("leaves the others where they are when one more arrives", () => {
    const samples = [3100, 4000, 3150, 4010, 9000].map((ms) => ({ ms }));
    const before = pileUp(samples, box).dots;
    const after = pileUp([...samples, { ms: 4020 }], box).dots;
    expect(after.slice(0, 5)).toEqual(before);
    expect(after[5].lift).toBe(20);
  });

  it("keeps the ends inside", () => {
    const [first, last] = pileUp([{ ms: 100 }, { ms: 9 * DAY }], box).dots;
    expect(first.x).toBe(5);
    expect(last.x).toBe(995);
  });

  it("puts each dot within half a dot of its true place", () => {
    for (const ms of [1500, 3900, 62_000, 5 * HOUR]) {
      const [dot] = pileUp([{ ms }], box).dots;
      expect(Math.abs(dot.x - shareAt(ms, DAY) * 1000)).toBeLessThanOrEqual(5);
    }
  });

  it("shrinks the dots only when the pile would be too tall", () => {
    const sizes = { ...box, pitches: [12, 10, 8, 6], maxHeight: 110 };
    expect(pileUp(crowd(20), sizes).pitch).toBe(12);
    expect(pileUp(crowd(120), sizes).pitch).toBeLessThan(10);
  });

  it("overlaps rows rather than growing when even the smallest dots do not fit", () => {
    const pile = pileUp(crowd(500), { width: 300, endMs: DAY, pitches: [12, 8], maxHeight: 40 });
    expect(pile.pitch).toBe(8);
    expect(pile.height).toBeCloseTo(40);
    expect(Math.max(...pile.dots.map(({ lift }) => lift + 8))).toBeCloseTo(40);
  });

  it("copes with no dots", () => {
    expect(pileUp([], box)).toEqual({ dots: [], pitch: 10, height: 0 });
  });
});

describe("heightBetween", () => {
  it("counts only the dots between the two places", () => {
    const pile = {
      pitch: 10,
      dots: [
        { x: 100, lift: 0 },
        { x: 100, lift: 10 },
        { x: 300, lift: 0 },
      ],
    };
    expect(heightBetween(pile, 106, 200)).toBe(0);
    expect(heightBetween(pile, 104, 200)).toBe(20);
    expect(heightBetween(pile, 150, 296)).toBe(10);
  });
});

describe("median", () => {
  it("takes the middle, or halfway between the middle two", () => {
    expect(median([9, 1, 5])).toBe(5);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
  });
});
