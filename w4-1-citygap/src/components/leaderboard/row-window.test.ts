import { describe, expect, it } from "vitest";
import { rowWindow } from "./row-window";

const SCREEN = 900;
const ROW = 48;

/** Indexes of the rows that touch the screen when the list starts at `top`. */
function onScreen(top: number, count: number): [number, number] {
  const first = Math.floor(Math.max(0, -top) / ROW);
  const last = Math.ceil((SCREEN - top) / ROW) - 1;
  return [Math.min(first, count - 1), Math.min(last, count - 1)];
}

describe("rowWindow", () => {
  it("covers every row on screen with rows to spare, wherever the page is scrolled", () => {
    const count = 1236;
    for (let top = 400; top > -count * ROW; top -= 37) {
      const { first, end } = rowWindow(top, SCREEN, ROW, count);
      const [from, to] = onScreen(top, count);
      expect(first).toBeLessThanOrEqual(Math.max(0, from - 10));
      expect(end).toBeGreaterThanOrEqual(Math.min(count, to + 1 + 5));
      expect(end - first).toBeLessThan(60);
    }
  });

  it("stays the same while the page moves less than a row", () => {
    expect(rowWindow(-960, SCREEN, ROW, 1236)).toEqual(rowWindow(-1000, SCREEN, ROW, 1236));
  });

  it("never goes past a short list", () => {
    expect(rowWindow(0, SCREEN, ROW, 3)).toEqual({ first: 0, end: 3, rowHeight: ROW });
    expect(rowWindow(0, SCREEN, ROW, 0)).toEqual({ first: 0, end: 0, rowHeight: ROW });
  });

  it("still ends at the last row when the list got shorter than the page is scrolled", () => {
    const { first, end } = rowWindow(-40_000, SCREEN, ROW, 12);
    expect(first).toBe(0);
    expect(end).toBe(12);
  });
});
