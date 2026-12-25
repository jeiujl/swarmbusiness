import { describe, expect, it } from "vitest";
import { placePopover, type PlaceOptions } from "@/components/ui/place-popover";

const VIEW = { width: 1440, height: 900 };
const SIZE = { width: 200, height: 120 };
const below: PlaceOptions = { side: "bottom", align: "start", gap: 4, margin: 8 };

describe("placePopover", () => {
  it("sits below its anchor, left edges together", () => {
    const anchor = { left: 300, top: 100, width: 90, height: 28 };
    expect(placePopover(anchor, SIZE, VIEW, below)).toMatchObject({ left: 300, top: 132, side: "bottom" });
  });

  it("lines up with the middle or the far edge when asked to", () => {
    const anchor = { left: 300, top: 400, width: 90, height: 28 };
    expect(placePopover(anchor, SIZE, VIEW, { ...below, align: "center" }).left).toBe(245);
    expect(placePopover(anchor, SIZE, VIEW, { ...below, align: "end" }).left).toBe(190);
  });

  it("flips when there is no room on its side and more on the other", () => {
    const anchor = { left: 20, top: 850, width: 200, height: 40 };
    expect(placePopover(anchor, SIZE, VIEW, below)).toMatchObject({ left: 20, top: 726, side: "top" });
  });

  it("stays on its side when the other has even less room", () => {
    const anchor = { left: 20, top: 60, width: 200, height: 40 };
    expect(placePopover(anchor, { width: 200, height: 880 }, VIEW, below).side).toBe("bottom");
  });

  it("never runs past the edge of the window: a long menu is cut to the room it has", () => {
    const short = { width: 844, height: 390 };
    const high = placePopover({ left: 20, top: 100, width: 90, height: 44 }, { width: 200, height: 640 }, short, below);
    expect(high).toMatchObject({ side: "bottom", top: 148 });
    expect(high.top + high.maxHeight).toBe(382);
    const low = placePopover({ left: 20, top: 300, width: 90, height: 44 }, { width: 200, height: 640 }, short, below);
    expect(low).toMatchObject({ side: "top", top: 8, maxHeight: 288 });
  });

  it("slides back inside the window", () => {
    const anchor = { left: 1400, top: 100, width: 30, height: 28 };
    expect(placePopover(anchor, SIZE, VIEW, below).left).toBe(1232);
    expect(placePopover({ ...anchor, left: 0 }, SIZE, VIEW, { ...below, align: "center" }).left).toBe(8);
  });

  it("keeps its first words in view when it is wider than the window", () => {
    const anchor = { left: 100, top: 100, width: 30, height: 28 };
    expect(placePopover(anchor, { width: 500, height: 80 }, { width: 390, height: 844 }, below).left).toBe(8);
  });

  it("works sideways too", () => {
    const anchor = { left: 100, top: 100, width: 30, height: 28 };
    const beside = placePopover(anchor, SIZE, VIEW, { ...below, side: "left", align: "center" });
    expect(beside).toMatchObject({ left: 134, top: 54, side: "right" });
  });
});
