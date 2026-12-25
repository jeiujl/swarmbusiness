import { describe, expect, it } from "vitest";
import { type Board, firstCard, neighbour, nextPlace, positionOf, stageBeside, withMove } from "./board-order";
import { nearestSlot, shiftFor, slotTops } from "./slots";

const board: Board = {
  new: ["a", "b", "c"],
  qualified: [],
  booked: ["d"],
  quoted: ["e", "f"],
  won: [],
  lost: ["g"],
};

describe("withMove", () => {
  it("puts a card at an exact place in another column", () => {
    const next = withMove(board, "a", { stage: "quoted", index: 1 });
    expect(next.quoted).toEqual(["e", "a", "f"]);
    expect(next.new).toEqual(["b", "c"]);
  });

  it("reorders within a column, counting places without the moved card", () => {
    expect(withMove(board, "a", { stage: "new", index: 2 }).new).toEqual(["b", "c", "a"]);
    expect(withMove(board, "c", { stage: "new", index: 0 }).new).toEqual(["c", "a", "b"]);
  });

  it("clamps a place that no longer exists and never touches the original", () => {
    expect(withMove(board, "d", { stage: "lost", index: 99 }).lost).toEqual(["g", "d"]);
    expect(board.booked).toEqual(["d"]);
  });

  it("keeps every card exactly once", () => {
    const next = withMove(board, "f", { stage: "won", index: 0 });
    expect(Object.values(next).flat().sort()).toEqual(Object.values(board).flat().sort());
  });
});

describe("moving focus", () => {
  it("steps up and down and stops at the ends", () => {
    expect(neighbour(board, "b", "up")).toBe("a");
    expect(neighbour(board, "b", "down")).toBe("c");
    expect(neighbour(board, "a", "up")).toBeNull();
    expect(neighbour(board, "c", "down")).toBeNull();
  });

  it("skips empty columns and keeps the row where it can", () => {
    expect(neighbour(board, "c", "right")).toBe("d");
    expect(neighbour(board, "f", "right")).toBe("g");
    expect(neighbour(board, "f", "left")).toBe("d");
    expect(neighbour(board, "a", "left")).toBeNull();
  });

  it("starts at the first card when the current one is gone", () => {
    expect(neighbour(board, "missing", "down")).toBe("a");
    expect(firstCard({ ...board, new: [] })).toBe("d");
    expect(
      firstCard({ new: [], qualified: [], booked: [], quoted: [], won: [], lost: [] }),
    ).toBeNull();
  });
});

describe("carrying a card with the keyboard", () => {
  it("stops in empty columns, unlike focus", () => {
    expect(nextPlace(board, "c", "right")).toEqual({ stage: "qualified", index: 0 });
  });

  it("can go below the last card of another column", () => {
    expect(nextPlace(board, "f", "left")).toEqual({ stage: "booked", index: 1 });
  });

  it("stays inside the board", () => {
    expect(nextPlace(board, "a", "left")).toBeNull();
    expect(nextPlace(board, "g", "right")).toBeNull();
    expect(nextPlace(board, "a", "up")).toBeNull();
    expect(nextPlace(board, "c", "down")).toBeNull();
  });

  it("knows the stages beside each other", () => {
    expect(stageBeside("new", -1)).toBeNull();
    expect(stageBeside("quoted", 1)).toBe("won");
    expect(positionOf(board, "f")).toEqual({ stage: "quoted", index: 1 });
  });
});

describe("drop slots", () => {
  it("offers one more place than there are cards", () => {
    expect(slotTops(100, [80, 120], 8)).toEqual([100, 188, 316]);
    expect(slotTops(100, [], 8)).toEqual([100]);
  });

  it("picks the slot nearest to the card in the hand", () => {
    const tops = slotTops(100, [80, 120], 8);
    expect(nearestSlot(tops, -500)).toBe(0);
    expect(nearestSlot(tops, 143)).toBe(0);
    expect(nearestSlot(tops, 145)).toBe(1);
    expect(nearestSlot(tops, 9000)).toBe(2);
  });

  it("closes the hole a card leaves and opens one where it lands", () => {
    // Four cards, the second one held.
    const shifts = (gap: number | null) => [0, 2, 3].map((index) => shiftFor(index, 1, gap));
    expect(shifts(1)).toEqual([0, 0, 0]);
    expect(shifts(0)).toEqual([1, 0, 0]);
    expect(shifts(3)).toEqual([0, -1, -1]);
    expect(shifts(null)).toEqual([0, -1, -1]);
  });

  it("only moves cards below the gap in a column the card did not come from", () => {
    expect([0, 1, 2].map((index) => shiftFor(index, null, 1))).toEqual([0, 1, 1]);
  });
});
